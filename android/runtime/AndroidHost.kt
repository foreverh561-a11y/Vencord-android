// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.runtime

import android.content.Context
import android.content.Intent
import android.net.Uri

/** Local host implementation. Not exposed to arbitrary web pages. */
class AndroidHost(context: Context) {
    private val app = context.applicationContext
    private val preferences = app.getSharedPreferences("vencord", Context.MODE_PRIVATE)
    private val allowedKeys = setOf("vencord.settings", "vencord.quickCss")

    fun readPreference(key: String): String? {
        require(key in allowedKeys) { "Unsupported preference" }
        return preferences.getString(key, null)
    }

    fun writePreference(key: String, value: String) {
        require(key in allowedKeys) { "Unsupported preference" }
        require(value.toByteArray(Charsets.UTF_8).size <= 1024 * 1024) { "Preference too large" }
        check(preferences.edit().putString(key, value).commit()) { "Preference write failed" }
    }

    fun openHttpsUrl(value: String) {
        val uri = Uri.parse(value)
        require(uri.scheme == "https" && !uri.host.isNullOrBlank() && uri.userInfo == null) {
            "Only HTTPS links without embedded credentials are supported"
        }
        val intent = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        app.startActivity(intent)
    }
}
