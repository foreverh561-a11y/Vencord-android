// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.update

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.os.Build
import java.io.File
import java.security.MessageDigest

internal class ApkInstaller(private val context: Context) {
    private val pm = context.packageManager

    @Suppress("DEPRECATION")
    fun installed(): PackageInfo = pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)

    private fun certificates(info: PackageInfo): Set<List<Byte>> {
        val sha = MessageDigest.getInstance("SHA-256")
        return info.signingInfo?.apkContentsSigners?.map { sha.digest(it.toByteArray()).toList() }?.toSet().orEmpty()
    }

    @Suppress("DEPRECATION")
    fun verify(file: File, code: Long) {
        val candidate = pm.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNING_CERTIFICATES)
            ?: throw UpdateError("Android could not verify the downloaded package.")
        val current = installed()
        if (candidate.packageName != context.packageName || candidate.longVersionCode != code ||
            code <= current.longVersionCode)
            throw UpdateError("Wrong package or version. This update cannot be installed.")
        val signers = certificates(current)
        if (signers.isEmpty() || signers != certificates(candidate))
            throw UpdateError("Signing certificate mismatch. The update was blocked.")
        if (candidate.applicationInfo?.minSdkVersion?.let { it > Build.VERSION.SDK_INT } == true)
            throw UpdateError("This update requires a newer Android version.")
    }

    fun install(file: File, code: Long) {
        verify(file, code)
        val installer = pm.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(context.packageName)
        params.setSize(file.length())
        if (Build.VERSION.SDK_INT >= 31)
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
        val id = installer.createSession(params)
        try {
            installer.openSession(id).use { session ->
                session.openWrite("base.apk", 0, file.length()).use { output ->
                    file.inputStream().use { it.copyTo(output, 65536) }
                    session.fsync(output)
                }
                // Android fills in status and the user confirmation intent on the private receiver.
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                    (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
                val result = Intent(context, InstallReceiver::class.java).setAction(INSTALL_ACTION)
                val pending = PendingIntent.getBroadcast(context, id, result, flags)
                session.commit(pending.intentSender)
            }
        } catch (error: Exception) {
            runCatching { installer.abandonSession(id) }
            throw error
        }
    }
}

private const val INSTALL_ACTION = "dev.vencord.android.INSTALL_RESULT"

class InstallReceiver : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != INSTALL_ACTION) return
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        Updates.get(context).installationResult(status, intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT))
    }
}
