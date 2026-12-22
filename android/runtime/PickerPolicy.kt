// SPDX-License-Identifier: GPL-3.0-or-later
package dev.vencord.android.runtime

internal object PickerPolicy {
    fun mimeTypes(accept: Array<String>) = accept.flatMap { it.split(',') }
        .map { it.trim().lowercase() }.filter { '/' in it }.distinct()

    // Only offer the photo picker for filters it can honour. Keep DocumentsUI
    // available for mixed files and gallery providers on older Android devices.
    fun photoType(types: List<String>): String? = when {
        types.isEmpty() || "*/*" in types -> "*/*"
        types.size == 1 && (types[0].startsWith("image/") || types[0].startsWith("video/")) -> types[0]
        types.toSet() == setOf("image/*", "video/*") -> "*/*"
        else -> null
    }
}
