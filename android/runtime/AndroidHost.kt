// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.runtime

import android.content.Context
import android.content.Intent
import android.net.Uri

/** Local host implementation. Not exposed to arbitrary web pages. */
class AndroidHost(context: Context) {
    private val app = context.applicationContext
    private val preferences = app.getSharedPreferences("vencord", Context.MODE_PRIVATE)

    fun readPreference(key: String): String? {
        RuntimePolicy.checkPreference(key)
        return preferences.getString(key, null)
    }

    fun writePreference(key: String, value: String) {
        RuntimePolicy.checkPreference(key, value)
        preferences.edit().putString(key, value).apply()
    }

    fun openHttpsUrl(value: String) {
        require(RuntimePolicy.externalHost(value) != null)
        val uri = Uri.parse(value)
        val intent = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        app.startActivity(intent)
    }
}
