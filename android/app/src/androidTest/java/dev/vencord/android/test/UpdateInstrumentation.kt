// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.test

import android.app.Activity
import android.app.Instrumentation
import android.os.Bundle
import dev.vencord.android.runtime.AndroidHost
import dev.vencord.android.runtime.RuntimePolicy
import dev.vencord.android.update.ApkInstaller
import dev.vencord.android.update.Phase
import dev.vencord.android.update.Releases
import dev.vencord.android.update.UpdateError
import dev.vencord.android.update.Updates
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

// Both runs use the real package manager and app storage without starting Discord.
class UpdateInstrumentation : Instrumentation() {
    override fun onCreate(arguments: Bundle?) {
        super.onCreate(arguments)
        start()
    }

    override fun onStart() {
        val result = Bundle()
        try {
            val app = targetContext
            val code = app.packageManager.getPackageInfo(app.packageName, 0).longVersionCode
            val installer = ApkInstaller(app)
            val host = AndroidHost(app)
            val settings = """{"plugins":{"VoiceMessages":{"enabled":true}}}"""
            val css = "body { --test: saved; }"
            val current = fixture("v3")
            when (code) {
                3L -> {
                    val next = download(installer)
                    reject(installer, next, 5L, "Wrong version")
                    reject(installer, current, 3L, "Reinstall")
                    reject(installer, fixture("other-signer"), 4L, "Foreign signer")
                    val invalid = File(app.cacheDir, "invalid.apk")
                    next.inputStream().use { input -> invalid.outputStream().use { it.write(input.read()) } }
                    reject(installer, invalid, 4L, "Truncated APK")
                    confirmInstallRequest(installer, next)
                    host.writePreference(RuntimePolicy.SETTINGS, settings)
                    host.writePreference(RuntimePolicy.CSS, css)
                    // Wait for the asynchronous SharedPreferences writes before replacing the APK.
                    check(app.getSharedPreferences("vencord", 0).edit().commit())
                }
                4L -> {
                    reject(installer, current, 3L, "Downgrade")
                    check(host.readPreference(RuntimePolicy.SETTINGS) == settings) { "Plugin setting lost" }
                    check(host.readPreference(RuntimePolicy.CSS) == css) { "QuickCSS lost" }
                }
                else -> error("Unexpected installed version $code")
            }
            result.putString("result", "validated-$code")
            finish(Activity.RESULT_OK, result)
        } catch (failure: Throwable) {
            result.putString("error", failure.stackTraceToString())
            finish(Activity.RESULT_CANCELED, result)
        }
    }

    private fun reject(installer: ApkInstaller, file: File, version: Long, reason: String) {
        check(runCatching { installer.verify(file, version) }.exceptionOrNull() is UpdateError) {
            "$reason must be rejected"
        }
    }

    private fun download(installer: ApkInstaller): File {
        val filename = "Vencord-Android-4.apk"
        val releases = Releases { url, consume ->
            val asset = when {
                url.contains("/releases?") -> "feed.json"
                url.endsWith("/$filename.sha256") -> "checksum.txt"
                url.endsWith("/$filename") -> "v4.apk"
                else -> error("Unexpected download URL")
            }
            context.assets.open(asset).use(consume)
        }
        val release = checkNotNull(releases.latest())
        var received = 0L
        val file = releases.download(File(targetContext.cacheDir, "updates"), release, 3L, {
            check(it > received)
            received = it
        }, installer::verify)
        check(received == release.size)
        return file
    }

    private fun confirmInstallRequest(installer: ApkInstaller, file: File) {
        val latch = CountDownLatch(1)
        val app = targetContext
        val state = Updates.get(app)
        runOnMainSync {
            state.listener = {
                if (state.phase == Phase.CONFIRM || state.phase == Phase.FAILED) latch.countDown()
            }
        }
        installer.install(file, 4L)
        check(latch.await(60, TimeUnit.SECONDS)) { "Missing Android installer callback" }
        check(state.phase == Phase.CONFIRM) { state.error }
        runOnMainSync { state.listener = null }
        checkNotNull(state.takeConfirmation())
        // Do not auto-approve a user prompt. The runner updates via adb once this session is gone.
        val service = app.packageManager.packageInstaller
        service.mySessions.filter { it.appPackageName == app.packageName }.forEach {
            service.abandonSession(it.sessionId)
        }
    }

    private fun fixture(name: String): File {
        val file = File(targetContext.cacheDir, "$name.apk")
        context.assets.open("$name.apk").use { input ->
            file.outputStream().use { output -> input.copyTo(output) }
        }
        return file
    }
}
