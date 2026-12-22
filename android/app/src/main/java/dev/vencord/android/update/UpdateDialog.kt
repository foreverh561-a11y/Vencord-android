// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.update

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.provider.Settings
import android.text.format.Formatter
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.widget.Button
import android.widget.ProgressBar
import android.widget.TextView
import dev.vencord.android.R

private const val ALLOW_INSTALL = 36

internal class UpdateDialog(private val activity: Activity) {
    private val updates = Updates.get(activity)
    private val root = activity.findViewById<View>(android.R.id.content)
    private var continueInstall = false
    private var sheet: Dialog? = null
    private val trigger = activity.findViewById<View>(R.id.updates)

    init {
        trigger.setOnClickListener { updates.check(true) }
        root.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> fit() }
        if (updates.phase == Phase.IDLE || updates.phase == Phase.CURRENT || updates.phase == Phase.FAILED)
            updates.check(false)
    }

    fun resume() {
        updates.listener = ::render
        render()
    }

    fun pause() {
        updates.listener = null
    }

    fun destroy() {
        sheet?.dismiss()
    }

    private fun fit() {
        val dp = activity.resources.displayMetrics.density
        if (root.width > 0) sheet?.window?.setLayout(
            minOf((460 * dp).toInt(), (root.width - 28 * dp).toInt().coerceAtLeast(1)),
            ViewGroup.LayoutParams.WRAP_CONTENT
        )
    }

    private fun hide() {
        continueInstall = false
        updates.hide()
    }

    private fun show(): Dialog {
        sheet?.let { return it }
        val dialog = Dialog(activity)
        sheet = dialog
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)
        dialog.setContentView(R.layout.updates)
        dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        dialog.setOnCancelListener { hide() }
        dialog.findViewById<Button>(R.id.update_secondary).setOnClickListener { hide() }
        dialog.findViewById<Button>(R.id.update_primary).setOnClickListener {
            when (updates.phase) {
                Phase.FAILED, Phase.AVAILABLE -> {
                    if (updates.available) {
                        continueInstall = true
                        updates.download()
                    } else updates.check(true)
                }
                Phase.PERMISSION -> requestPermission()
                Phase.READY -> updates.install()
                Phase.COMPLETE -> hide()
                Phase.CURRENT -> updates.check(true)
                else -> Unit
            }
        }
        dialog.show()
        fit()
        return dialog
    }

    private fun requestPermission() {
        if (updates.canInstall) {
            continueInstall = true
            updates.permissionResult()
            return
        }
        try {
            val settings = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
            activity.startActivityForResult(settings, ALLOW_INSTALL)
        } catch (_: RuntimeException) {
            updates.fail("Open Android Settings and allow Vencord Android to install unknown apps, then retry.")
        }
    }

    fun activityResult(code: Int) {
        if (code == ALLOW_INSTALL) {
            continueInstall = true
            updates.permissionResult()
        }
    }

    private fun size(bytes: Long) = Formatter.formatShortFileSize(activity, bytes)

    @SuppressLint("SetTextI18n")
    private fun render() {
        if (activity.isFinishing || activity.isDestroyed) return
        if (!updates.visible) {
            sheet?.dismiss()
            sheet = null
            return
        }
        val phase = updates.phase
        if (phase == Phase.READY && continueInstall) {
            continueInstall = false
            return updates.install()
        }
        if (phase == Phase.CONFIRM) {
            val pending = updates.takeConfirmation() ?: return
            try {
                activity.startActivity(pending)
            } catch (_: RuntimeException) {
                updates.fail("Unable to open Android’s package installer.")
            }
            return
        }

        val release = updates.release
        val dialog = show()
        fun text(id: Int) = dialog.findViewById<TextView>(id)
        text(R.id.installed).text = updates.installed
        text(R.id.latest).text = release?.let { "${it.version} (${it.code})" }
            ?: if (phase == Phase.CURRENT) "No public release" else "—"
        text(R.id.apk_size).text = release?.let { size(it.size) } ?: "—"
        val notes = release?.notes.orEmpty()
        text(R.id.changes_title).visibility = if (notes.isEmpty()) View.GONE else View.VISIBLE
        text(R.id.changes).text = notes

        val percent = (updates.bytes * 100 / (release?.size ?: 1L)).toInt()
        val (title, detail, button) = when (phase) {
            Phase.CHECKING -> Triple("Checking for updates…", "Looking for a stable GitHub release.", "")
            Phase.CURRENT -> Triple("You’re up to date", "No newer Android release is available.", "Check again")
            Phase.AVAILABLE -> Triple("Update available", "Your settings, plugins and app data will be kept.", "Download and Install")
            Phase.DOWNLOADING -> Triple(if (percent == 100) "Verifying update…" else "Downloading update",
                "$percent%   ·   ${size(updates.bytes)} of ${size(release!!.size)}", "")
            Phase.PERMISSION -> Triple("Installation permission", "The APK is verified. Allow Vencord Android to install apps from this source, then return here.", "Open Android Settings")
            Phase.READY -> Triple("Ready to install", "The package and signing certificate are verified.", "Install update")
            Phase.INSTALLING -> Triple("Installing update…", "Confirm the update in Android’s installer. The app may close during installation.", "")
            Phase.COMPLETE -> Triple("Update installed", "Reopen Vencord Android to use the new version.", "Done")
            Phase.FAILED -> Triple("Update paused", updates.error, "Retry")
            else -> return
        }
        text(R.id.update_title).text = title
        text(R.id.update_detail).apply {
            text = detail
            setTextColor(Color.parseColor(if (phase == Phase.FAILED) "#FFABAE" else "#C4C7D1"))
        }
        dialog.findViewById<ProgressBar>(R.id.update_progress).apply {
            visibility = if (phase in listOf(Phase.DOWNLOADING, Phase.CHECKING, Phase.INSTALLING)) View.VISIBLE else View.GONE
            isIndeterminate = phase != Phase.DOWNLOADING
            progress = percent
        }
        text(R.id.update_primary).apply {
            visibility = if (button.isEmpty()) View.GONE else View.VISIBLE
            text = button
        }
        text(R.id.update_secondary).text = when (phase) {
            Phase.AVAILABLE, Phase.PERMISSION, Phase.READY -> "Remind Me Later"
            Phase.INSTALLING, Phase.DOWNLOADING -> "Hide"
            else -> "Close"
        }
    }
}
