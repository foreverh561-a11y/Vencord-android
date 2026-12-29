// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.View
import android.webkit.*
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import dev.vencord.android.runtime.AndroidBridge
import dev.vencord.android.runtime.AndroidHost
import dev.vencord.android.runtime.RuntimePolicy
import dev.vencord.android.update.UpdateDialog

class MainActivity : Activity() {
    private val host by lazy { AndroidHost(this) }
    private val services by lazy { PluginServices(this) }
    private val chrome = DiscordChromeClient(this)
    private var browser: WebView? = null
    private lateinit var updates: UpdateDialog
    private var status = R.string.loading
    private val startupHandler = Handler(Looper.getMainLooper())
    private var startupGeneration = 0
    private var startupSince = 0L
    private var startupVisible = true
    private var recovery: AlertDialog? = null
    private var linkDialog: AlertDialog? = null
    private val appUrl = RuntimePolicy.ORIGIN + "/app"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.main)
        updates = UpdateDialog(this)
        findViewById<View>(R.id.startup_retry).setOnClickListener { reloadDiscord() }
        findViewById<View>(R.id.startup_settings).setOnClickListener { showRecovery() }
        findViewById<View>(R.id.startup_continue).setOnClickListener { hideStartup() }
        val view = runCatching { WebView(this) }.getOrNull() ?: return requireWebView()
        browser = view
        WebView.setWebContentsDebuggingEnabled(false)
        view.setBackgroundColor(Color.rgb(30, 31, 34))
        view.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        val settings = view.settings
        val chromeVersion = Regex("Chrome/(\\d+)").find(settings.userAgentString)
            ?.groupValues?.get(1)?.toIntOrNull() ?: 0
        if (chromeVersion < 120) return requireWebView()

        with(settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = false
            mediaPlaybackRequiresUserGesture = true
            textZoom = 100
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            // Discord's mobile landing page omits the full web client and its settings.
            userAgentString = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 " +
                "(KHTML, like Gecko) Chrome/$chromeVersion.0.0.0 Safari/537.36"
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, false)
        view.webViewClient = Navigation()
        view.webChromeClient = chrome
        if (!AndroidBridge(view, host, ::confirmLink, services, ::androidControl).install()) return requireWebView()

        findViewById<FrameLayout>(R.id.content).addView(view, 0,
            FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        // Use the WebView's window, not the physical display, in split and freeform modes.
        view.addOnLayoutChangeListener { _, left, _, right, _, oldLeft, _, oldRight, _ ->
            if (right - left != oldRight - oldLeft) updateViewport(view)
        }
        view.loadUrl(appUrl)
        view.post { updateViewport(view) }
    }

    private fun startupText(message: Int, actions: Boolean = false) {
        findViewById<TextView>(R.id.startup_status).setText(message)
        findViewById<View>(R.id.startup_actions).visibility = if (actions) View.VISIBLE else View.GONE
        findViewById<View>(R.id.startup_progress).visibility = if (actions) View.GONE else View.VISIBLE
    }

    private fun showStartup() {
        startupGeneration++
        startupSince = SystemClock.elapsedRealtime()
        startupVisible = true
        findViewById<View>(R.id.startup_overlay).apply {
            animate().cancel()
            alpha = 1f
            visibility = View.VISIBLE
        }
        startupText(R.string.startup_connecting)
    }

    private fun hideStartup() {
        if (!startupVisible) return
        startupVisible = false
        startupGeneration++
        val generation = startupGeneration
        findViewById<View>(R.id.startup_overlay).apply {
            animate().alpha(0f).setDuration(180).withEndAction {
                if (generation == startupGeneration && !startupVisible) visibility = View.GONE
            }.start()
        }
    }

    // Wait for visible Discord UI, including sign-in pages, not only HTML completion.
    private fun probeStartup(view: WebView, generation: Int) {
        if (generation != startupGeneration || !startupVisible || view !== browser || isDestroyed) return
        if (SystemClock.elapsedRealtime() - startupSince >= 15000L) startupText(R.string.startup_slow, true)
        view.evaluateJavascript("window.Vencord?.androidStartupState?.() ?? 'connecting'") { result ->
            if (generation != startupGeneration || !startupVisible || view !== browser || isDestroyed) return@evaluateJavascript
            when (result) {
                "\"ready\"" -> {
                    status = R.string.hooked
                    hideStartup()
                }
                "\"auth\"" -> hideStartup()
                else -> {
                    if (SystemClock.elapsedRealtime() - startupSince >= 15000L) {
                        startupText(R.string.startup_slow, true)
                    } else {
                        startupText(if (result == "\"plugins\"") R.string.startup_plugins else R.string.startup_connecting)
                    }
                    startupHandler.postDelayed({ probeStartup(view, generation) }, 350)
                }
            }
        }
    }

    private fun reloadDiscord() {
        browser?.let { if (RuntimePolicy.isDiscord(it.url.orEmpty())) it.reload() else it.loadUrl(appUrl) }
    }

    private fun androidControl(action: String, reply: (Boolean, String?) -> Unit) {
        if (isFinishing || isDestroyed || !hasWindowFocus()) return reply(false, null)
        when (action) {
            "info" -> {
                val info = packageManager.getPackageInfo(packageName, 0)
                reply(true, "${info.versionName} (${info.longVersionCode})")
            }
            "updates" -> { reply(true, null); updates.check() }
            "services" -> { reply(true, null); services.settings() }
            "reload" -> {
                reply(true, null)
                AlertDialog.Builder(this).setTitle("Reload Discord?")
                    .setMessage("Your settings and sign-in will be kept.")
                    .setNegativeButton(android.R.string.cancel, null)
                    .setPositiveButton(R.string.reload) { _, _ -> reloadDiscord() }.show()
            }
            else -> reply(false, null)
        }
    }

    // Android Back at the root is a recovery entry point even if Webpack cannot load.
    private fun showRecovery() {
        if (isFinishing || isDestroyed || recovery?.isShowing == true) return
        recovery = AlertDialog.Builder(this).setTitle(getString(R.string.app_name) + "\n" + getString(status))
            .setItems(arrayOf("Reload Discord", "Check for updates", "Android settings", "Exit")) { _, which ->
                when (which) {
                    0 -> reloadDiscord()
                    1 -> updates.check()
                    2 -> services.settings()
                    3 -> finish()
                }
            }.setNegativeButton(android.R.string.cancel, null).show()
    }

    private fun updateViewport(view: WebView) {
        val width = (view.width / resources.displayMetrics.density).toInt()
        if (width > 0) view.evaluateJavascript("window.Vencord?.resizeDesktop?.($width)", null)
    }

    private fun requireWebView() {
        AlertDialog.Builder(this).setTitle(R.string.app_name).setMessage(R.string.webview_required)
            .setCancelable(false).setPositiveButton(android.R.string.ok) { _, _ -> finish() }.show()
    }

    private fun confirmLink(url: String, result: (Boolean) -> Unit) {
        val domain = RuntimePolicy.externalHost(url)
        if (domain == null || linkDialog?.isShowing == true || isFinishing || isDestroyed) {
            result(false)
            return
        }
        linkDialog = AlertDialog.Builder(this)
            .setMessage(getString(R.string.external_link, domain))
            .setPositiveButton(R.string.open) { _, _ ->
                val opened = runCatching { host.openHttpsUrl(url) }.isSuccess
                if (!opened) toast(R.string.open_failed)
                result(opened)
            }
            .setNegativeButton(android.R.string.cancel) { _, _ -> result(false) }
            .setOnCancelListener { result(false) }
            .show()
    }

    private inner class Navigation : WebViewClient() {
        private var failed = false

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (!request.isForMainFrame) return false
            val url = request.url.toString()
            if (RuntimePolicy.isDiscord(url)) return false
            if (request.hasGesture()) confirmLink(url) { }
            return true
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            // POST navigations can skip shouldOverrideUrlLoading.
            if (!RuntimePolicy.isDiscord(url)) {
                view.stopLoading()
                view.loadUrl(appUrl)
                return
            }
            failed = false
            status = R.string.loading
            showStartup()
            val generation = startupGeneration
            startupHandler.postDelayed({ probeStartup(view, generation) }, 350)
            startupHandler.postDelayed({
                if (generation == startupGeneration && startupVisible) startupText(R.string.startup_slow, true)
            }, 15000)
            linkDialog?.cancel()
            services.cancel()
            chrome.cancelPending()
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (!request.isForMainFrame) return
            failed = true
            status = R.string.offline
            startupGeneration++
            startupText(R.string.startup_offline, true)
        }

        override fun onPageFinished(view: WebView, url: String) {
            if (failed || !RuntimePolicy.isDiscord(url)) return
            updateViewport(view)
            view.evaluateJavascript(
                "window.Vencord?.Plugins?.plugins?.Settings?.required ? (Vencord.Webpack.wreq ? 2 : 1) : 0"
            ) { state ->
                status = when (state) {
                    "2" -> R.string.hooked
                    "1" -> R.string.loaded
                    else -> R.string.failed
                }
            }
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            disposeBrowser()
            recreate()
            return true
        }
    }

    internal fun toast(message: Int) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        services.permission(code, results)
        chrome.permissionsResult(code, results)
    }

    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        super.onActivityResult(code, result, data)
        services.result(code, result, data)
        updates.activityResult(code)
        chrome.activityResult(code, result, data)
    }

    @Deprecated("Handles WebView history on Android 9 and later")
    override fun onBackPressed() {
        if (chrome.exitFullscreen()) return
        if (startupVisible) return showRecovery()
        val view = browser
        if (view == null) return finish()
        view.evaluateJavascript("window.Vencord?.closeNavigation?.() === true") { closed ->
            if (closed != "true" && view === browser && !isFinishing && !isDestroyed) {
                if (view.canGoBack()) view.goBack() else showRecovery()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        updates.resume()
    }

    override fun onPause() {
        updates.pause()
        super.onPause()
    }

    override fun onStop() {
        browser?.onPause()
        super.onStop()
    }

    override fun onStart() {
        super.onStart()
        browser?.onResume()
    }

    private fun disposeBrowser() {
        startupGeneration++
        startupHandler.removeCallbacksAndMessages(null)
        chrome.exitFullscreen()
        recovery?.dismiss()
        linkDialog?.dismiss()
        chrome.cancelPending()
        browser?.let {
            findViewById<FrameLayout>(R.id.content).removeView(it)
            it.destroy()
        }
        browser = null
    }

    override fun onDestroy() {
        services.cancel()
        updates.destroy()
        disposeBrowser()
        super.onDestroy()
    }
}
