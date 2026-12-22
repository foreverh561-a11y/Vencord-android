// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.update

import android.app.Application
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Handler
import android.os.Looper
import android.os.storage.StorageManager
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors

internal enum class Phase {
    IDLE, CHECKING, CURRENT, AVAILABLE, DOWNLOADING, PERMISSION, READY, INSTALLING, CONFIRM, COMPLETE, FAILED
}

// One owner per process. Resizing, switching tasks and opening settings cannot start parallel downloads.
internal class Updates private constructor(private val app: Application) {
    companion object {
        private var instance: Updates? = null
        fun get(context: Context) = instance ?: Updates(context.applicationContext as Application).also { instance = it }
    }

    private val preferences = app.getSharedPreferences("android.updates", Context.MODE_PRIVATE)
    private val directory = File(app.cacheDir, "updates")
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val releases = Releases()
    private val installer = ApkInstaller(app)
    private val current = installer.installed()
    val installed: String = "${current.versionName} (${current.longVersionCode})"
    var phase = Phase.IDLE
        private set
    var release: Release? = null
        private set
    var bytes = 0L
        private set
    var error = ""
        private set
    var visible = false
        private set
    var listener: (() -> Unit)? = null
    private var confirmation: Intent? = null
    private var apk: File? = null
    private var manual = false
    val available get() = (release?.code ?: 0L) > current.longVersionCode
    val canInstall get() = app.packageManager.canRequestPackageInstalls()

    fun check(requested: Boolean) {
        if (requested) {
            visible = true
            manual = true
        }
        if (phase !in listOf(Phase.IDLE, Phase.CURRENT, Phase.FAILED, Phase.AVAILABLE)) {
            listener?.invoke()
            return
        }
        manual = requested
        release = null
        bytes = 0
        transition(Phase.CHECKING)
        runTask {
            File(directory, "update.part").delete()
            val latest = releases.latest()
            if (latest == null || latest.code <= current.longVersionCode) {
                directory.listFiles()?.forEach { it.delete() }
            }
            main.post {
                release = latest
                if (available && (manual || shouldNotify(latest!!.code))) visible = true
                transition(if (available) Phase.AVAILABLE else Phase.CURRENT)
            }
        }
    }

    private fun shouldNotify(code: Long): Boolean =
        preferences.getLong("laterCode", 0) != code ||
            preferences.getLong("laterUntil", 0) <= System.currentTimeMillis()

    fun hide() {
        visible = false
        manual = false
        if (available && phase in listOf(Phase.AVAILABLE, Phase.READY, Phase.PERMISSION)) {
            preferences.edit().putLong("laterCode", release!!.code)
                .putLong("laterUntil", System.currentTimeMillis() + 86400000L).apply()
        }
        listener?.invoke()
    }

    fun download() {
        val next = release ?: return
        if (!available || phase !in listOf(Phase.AVAILABLE, Phase.FAILED)) return
        bytes = 0
        transition(Phase.DOWNLOADING)
        runTask {
            var percent = -1L
            val storage = app.getSystemService(StorageManager::class.java)
            if (storage.getAllocatableBytes(storage.getUuidForPath(app.cacheDir)) < next.size * 3)
                throw UpdateError("Free up space and retry the download.")
            val file = releases.download(directory, next, current.longVersionCode, { total ->
                val value = total * 100 / next.size
                if (value != percent) {
                    percent = value
                    main.post {
                        bytes = total
                        listener?.invoke()
                    }
                }
            }, installer::verify)
            main.post {
                apk = file
                bytes = next.size
                transition(if (canInstall) Phase.READY else Phase.PERMISSION)
            }
        }
    }

    fun permissionResult() {
        if (phase != Phase.PERMISSION) return
        if (canInstall) transition(Phase.READY)
        else fail("Installation permission was not granted. Allow this app to install updates and retry.")
    }

    fun install() {
        val next = release ?: return
        val file = apk ?: return
        if (phase != Phase.READY || !visible) return
        if (!canInstall) return transition(Phase.PERMISSION)
        transition(Phase.INSTALLING)
        runTask { installer.install(file, next.code) }
    }

    fun takeConfirmation(): Intent? {
        val pending = confirmation ?: return null
        confirmation = null
        transition(Phase.INSTALLING)
        return pending
    }

    fun installationResult(status: Int, intent: Intent?) {
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                if (intent == null) return fail("Android did not provide an installation prompt.")
                confirmation = intent
                visible = true
                transition(Phase.CONFIRM)
            }
            PackageInstaller.STATUS_SUCCESS -> {
                apk?.delete()
                transition(Phase.COMPLETE)
            }
            PackageInstaller.STATUS_FAILURE_ABORTED -> fail("Installation cancelled. Your existing app is unchanged.")
            PackageInstaller.STATUS_FAILURE_STORAGE -> fail("Android needs more storage to install this update.")
            PackageInstaller.STATUS_FAILURE_BLOCKED -> fail("Android blocked installation. Check your app installation permissions.")
            PackageInstaller.STATUS_FAILURE_CONFLICT -> fail("The installed package conflicts with this release. Update blocked.")
            PackageInstaller.STATUS_FAILURE_INCOMPATIBLE -> fail("The update is incompatible with this device.")
            else -> fail("Android could not install the update. Please retry.")
        }
    }

    fun fail(reason: String) {
        error = reason
        transition(Phase.FAILED)
    }

    private fun transition(next: Phase) {
        phase = next
        listener?.invoke()
    }

    private fun runTask(task: () -> Unit) {
        worker.execute {
            try {
                task()
            } catch (e: Exception) {
                val message = when (e) {
                    is UpdateError -> e.message!!
                    is IOException -> "Could not finish the request. Check your connection and free storage, then retry."
                    is SecurityException -> "Android blocked this operation. Check your installation permissions."
                    else -> "Could not verify the release or complete the update."
                }
                main.post { fail(message) }
            }
        }
    }
}
