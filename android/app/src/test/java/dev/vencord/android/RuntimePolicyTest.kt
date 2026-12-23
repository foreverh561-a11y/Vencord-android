// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android

import dev.vencord.android.runtime.PickerPolicy
import dev.vencord.android.runtime.RuntimePolicy
import org.junit.Assert.*
import org.junit.Test

class RuntimePolicyTest {
    @Test fun exportNamesAndSizesAreBounded() {
        assertTrue(RuntimePolicy.validExport("voice-message.ogg", 1024))
        for (bad in listOf("", "../file", "a/b", "a\\b", ".hidden", "file\nname"))
            assertFalse(RuntimePolicy.validExport(bad, 8))
        assertFalse(RuntimePolicy.validExport("a", 5592409))
    }

    @Test fun pickerPreservesAttachmentFilters() {
        val types = PickerPolicy.mimeTypes(arrayOf(" image/*,video/*", "IMAGE/*"))
        assertEquals(listOf("image/*", "video/*"), types)
        assertEquals("*/*", PickerPolicy.photoType(types))
        assertEquals("image/png", PickerPolicy.photoType(listOf("image/png")))
        assertEquals("*/*", PickerPolicy.photoType(emptyList()))
        assertNull(PickerPolicy.photoType(listOf("audio/*")))
        assertNull(PickerPolicy.photoType(listOf("application/json", "image/*")))
    }

    @Test fun onlyDiscordHttpsOriginCanUseTheRuntime() {
        assertTrue(RuntimePolicy.isDiscord("https://discord.com"))
        assertTrue(RuntimePolicy.isDiscord("https://discord.com:443/channels/@me"))
        for (url in listOf(
            "https://discord.com:444", "https://discord.com.example.org", "https://discord.com@example.org",
            "http://discord.com", "https://canary.discord.com", "https://example.org@discord.com",
            "https://discord.com\\@example.org", "file:///android_asset/", "data:text/plain,hello", "null"
        )) assertFalse(url, RuntimePolicy.isDiscord(url))
    }

    @Test fun externalIntentsMustHaveAnUnambiguousHttpsHost() {
        assertEquals("example.org", RuntimePolicy.externalHost("https://example.org/one?q=two#three"))
        for (url in listOf(
            "https://name:password@example.org", "https://@example.org", "https://host:65536",
            "https:example.org", "https://host\\@bad.org", "intent://host", "javascript:alert(1)",
            "file:///tmp", "http://host", "content://host", "//host"
        )) assertNull(url, RuntimePolicy.externalHost(url))
    }

    @Test fun preferencesAreBoundedByUtf8BytesAndKey() {
        RuntimePolicy.checkPreference("vencord.settings", "{}")
        val data = "é".repeat(512 * 1024)
        RuntimePolicy.checkPreference("vencord.quickCss", data)
        assertThrows(IllegalArgumentException::class.java) {
            RuntimePolicy.checkPreference("vencord.quickCss", data + "a")
        }
        assertThrows(IllegalArgumentException::class.java) { RuntimePolicy.checkPreference("other") }
    }
}
