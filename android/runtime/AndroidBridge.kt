// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.runtime

import android.webkit.WebView
import androidx.webkit.ScriptHandler
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

internal class AndroidBridge(
    private val view: WebView,
    private val host: AndroidHost,
    private val confirmLink: (String, (Boolean) -> Unit) -> Unit,
    private val services: dev.vencord.android.PluginServices,
    private val control: (String, (Boolean, String?) -> Unit) -> Unit
) {
    private val origins = setOf(RuntimePolicy.ORIGIN)
    private var snapshot: ScriptHandler? = null

    fun install(): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return false
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return false

        WebViewCompat.addWebMessageListener(view, "VencordAndroid", origins) { _, message, origin, mainFrame, reply ->
            if (!mainFrame || !RuntimePolicy.isDiscord(origin.toString()) ||
                message.type != WebMessageCompat.TYPE_STRING) return@addWebMessageListener
            val raw = message.data ?: return@addWebMessageListener
            // JSON escaping can expand a character to six code units.
            if (raw.length > 6 * RuntimePolicy.MAX_BYTES + 256) return@addWebMessageListener
            val request = runCatching { JSONObject(raw) }.getOrNull() ?: return@addWebMessageListener
            val id = request.optLong("id", -1)
            if (id < 1) return@addWebMessageListener

            fun respond(ok: Boolean, value: String? = null) {
                if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
                val result = JSONObject().put("id", id).put("ok", ok).put("value", value)
                reply.postMessage(result.toString())
            }

            try {
                val key = request.get("key") as String
                when (request.getString("action")) {
                    "read" -> respond(true, host.readPreference(key))
                    "write" -> {
                        host.writePreference(key, request.get("value") as String)
                        if (key == RuntimePolicy.SETTINGS) refreshSettings()
                        respond(true)
                    }
                    "copy", "save", "notice" -> services.handle(request.getString("action"), key,
                        request.get("value") as String) { respond(it) }
                    "open" -> confirmLink(request.get("value") as String) { respond(it) }
                    "control" -> control(key, ::respond)
                    else -> respond(false)
                }
            } catch (_: Exception) {
                // Never send native exceptions, request bodies or URLs to the page or logcat.
                respond(false)
            }
        }

        // WebKit runs document-start scripts in registration order. Replace only the small
        // snapshot when a setting changes, keeping the renderer installed across reloads.
        val bundle = view.context.assets.open("vencord.js").bufferedReader().use { it.readText() }
        WebViewCompat.addDocumentStartJavaScript(view, "if (self === top) window.__vcInstall = $bundle;", origins)
        refreshSettings()
        return true
    }

    private fun refreshSettings() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
        val raw = host.readPreference(RuntimePolicy.SETTINGS)
        val settings = if (raw == null) "null" else JSONObject.quote(raw)
        snapshot?.remove()
        snapshot = WebViewCompat.addDocumentStartJavaScript(
            view,
            "if (self === top) { try { window.__vcInstall($settings); } finally { delete window.__vcInstall; } }",
            origins
        )
    }
}
