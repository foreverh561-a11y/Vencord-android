// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android

import android.Manifest
import android.app.*
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import android.widget.Toast
import dev.vencord.android.runtime.RuntimePolicy

private const val SAVE = 51
private const val NOTIFY = 52
private const val CHANNEL = "plugin-events"

internal class PluginServices(private val activity: MainActivity) {
    private val prefs = activity.getSharedPreferences("android.services", 0)
    private var pending: Pair<String, (Boolean) -> Unit>? = null
    private var copying: AlertDialog? = null
    private var lastNotice = -10000L

    fun settings() {
        val enabled = prefs.getBoolean(CHANNEL, false)
        AlertDialog.Builder(activity)
            .setTitle("Android settings")
            .setMessage("Experimental Android Presence is off. Discord Web has no verified mobile presence mode. Browser sign-in is restored.\n\nNative plugin notifications are " +
                (if (enabled) "enabled." else "off.") + " When enabled, alerts can appear while the app is in the background.")
            .setPositiveButton(if (enabled) "Disable alerts" else "Enable alerts") { _, _ ->
                if (!enabled && Build.VERSION.SDK_INT >= 33 &&
                    activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), NOTIFY)
                else prefs.edit().putBoolean(CHANNEL, !enabled).apply()
            }.setNegativeButton("Close", null).show()
    }

    fun permission(code: Int, results: IntArray) {
        if (code == NOTIFY) prefs.edit().putBoolean(CHANNEL, results.singleOrNull() == PackageManager.PERMISSION_GRANTED).apply()
    }

    fun handle(action: String, key: String, value: String, done: (Boolean) -> Unit) {
        if (activity.isDestroyed || activity.isFinishing) return done(false)
        when (action) {
            "notice" -> {
                val manager = activity.getSystemService(NotificationManager::class.java)
                val now = android.os.SystemClock.elapsedRealtime()
                if (!prefs.getBoolean(CHANNEL, false) || !manager.areNotificationsEnabled() || now - lastNotice < 3000 ||
                    (Build.VERSION.SDK_INT >= 33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED))
                    return done(false)
                manager.createNotificationChannel(NotificationChannel(CHANNEL, "Vencord plugins", NotificationManager.IMPORTANCE_DEFAULT))
                val open = PendingIntent.getActivity(activity, 0, Intent(activity, MainActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
                manager.notify(50, Notification.Builder(activity, CHANNEL).setSmallIcon(R.drawable.ic_update)
                    .setContentTitle("Vencord · " + key.take(96)).setContentText(value.take(512))
                    .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(open).build())
                lastNotice = now
                done(true)
            }
            "copy" -> {
                if (!activity.hasWindowFocus() || copying?.isShowing == true || value.length > 100000) return done(false)
                copying = AlertDialog.Builder(activity).setTitle("Copy to Android clipboard?")
                    .setMessage(value.take(240)).setNegativeButton("Cancel") { _, _ -> done(false) }
                    .setOnCancelListener { done(false) }.setPositiveButton("Copy") { _, _ ->
                        done(runCatching {
                            activity.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Vencord", value))
                        }.isSuccess)
                    }.show()
            }
            "save" -> {
                if (!activity.hasWindowFocus() || pending != null || !RuntimePolicy.validExport(key, value.length))
                    return done(false)
                activity.startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
                    .putExtra(Intent.EXTRA_TITLE, key), SAVE)
                pending = value to done
            }
            else -> done(false)
        }
    }

    fun result(code: Int, status: Int, data: Intent?) {
        if (code != SAVE) return
        val (payload, done) = pending ?: return
        pending = null
        val uri = data?.data
        if (status != Activity.RESULT_OK || uri == null || uri.scheme != "content") return done(false)
        Thread {
            val ok = runCatching {
                val bytes = Base64.decode(payload, Base64.NO_WRAP)
                checkNotNull(activity.contentResolver.openOutputStream(uri, "wt")).use { it.write(bytes) }
            }.isSuccess
            activity.runOnUiThread {
                if (!activity.isDestroyed) {
                    Toast.makeText(activity, if (ok) "File saved" else "Save failed", Toast.LENGTH_SHORT).show()
                    done(ok)
                }
            }
        }.start()
    }

    fun cancel() {
        copying?.dismiss()
        copying = null
        pending = null
    }
}
