// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.runtime

import java.net.URI

internal object RuntimePolicy {
    const val ORIGIN = "https://discord.com"
    const val SETTINGS = "vencord.settings"
    const val CSS = "vencord.quickCss"
    const val MAX_BYTES = 1024 * 1024

    fun isDiscord(url: String): Boolean = runCatching {
        val uri = URI(url)
        uri.scheme == "https" && uri.rawAuthority in setOf("discord.com", "discord.com:443")
    }.getOrDefault(false)

    fun externalHost(url: String): String? = runCatching {
        val uri = URI(url)
        if (uri.scheme != "https" || uri.rawUserInfo != null || uri.port > 65535) return null
        uri.host
    }.getOrNull()

    fun validExport(name: String, length: Int) = length in 0..5592408 && name.length in 1..128 &&
        !name.startsWith('.') && name.none { it == '/' || it == '\\' || it.isISOControl() }

    fun checkPreference(key: String, value: String? = null) {
        require(key == SETTINGS || key == CSS) { "Unsupported preference" }
        if (value != null) {
            require(value.toByteArray(Charsets.UTF_8).size <= MAX_BYTES) { "Preference too large" }
        }
    }
}
