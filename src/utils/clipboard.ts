/*
 * Vencord, a Discord client mod
 * Copyright (c) 2025 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export function copyToClipboard(text: string): Promise<void> {
    if (IS_ANDROID) {
        const { copyText } = require("../../android/runtime/bridge") as typeof import("../../android/runtime/bridge");
        return navigator.clipboard?.writeText?.(text).catch(() => copyText(text)) ?? copyText(text);
    }
    return IS_DISCORD_DESKTOP ? DiscordNative.clipboard.copy(text) : navigator.clipboard.writeText(text);
}
