/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// @ts-check

const platformReasons = new Map([
    ["browser", "Requires a full browser or an extension."],
    ["desktop", "Requires Electron or Vesktop."],
    ["discordDesktop", "Requires Discord Desktop."],
    ["vesktop", "Requires Vesktop."],
    ["dev", "Developer tools are disabled in the APK."]
]);

const pluginReasons = new Map([
    ["AlwaysTrust", "The Android build keeps Discord's link and download warnings."],
    ["BetterSessions", "The Android build skips device session tracking."],
    ["ConsoleShortcuts", "WebView debugging and console helpers are disabled."],
    ["Decor", "Requires third-party authorization and token storage."],
    ["F8Break", "Requires developer tools."],
    ["MusicRichPresence", "The APK omits scrobbler API keys, native helpers and CSP overrides."],
    ["NoDevtoolsWarning", "The Android build keeps Discord's developer tools protections."],
    ["OpenInApp", "The Android bridge accepts only HTTPS links."],
    ["PictureInPicture", "The app has no picture-in-picture integration."],
    ["ReviewDB", "Requires third-party authorization and token storage."],
    ["SpotifyControls", "Requires access to the linked Spotify account token."],
    ["StreamerModeOnStream", "Screen sharing is unavailable."],
    ["Translate", "Provider keys and session settings are excluded from this APK."],
    ["VcNarrator", "WebView does not provide the required speech synthesis API."],
    ["VoiceDownload", "WebView downloads are unavailable."],
    ["WebContextMenus", "Requires clipboard and download actions unavailable in WebView."],
    ["WebRichPresence (arRPC)", "Requires a local arRPC server."],
    ["WebScreenShareFixes", "Screen sharing is unavailable."],
    ["XSOverlay", "Requires the desktop VR overlay service."]
]);

/**
 * @param {string} name
 * @param {string | null} target
 */
export function getAndroidExclusion(name, target) {
    if (target && target !== "web")
        return platformReasons.get(target) ?? `Unsupported plugin target (${target}).`;

    return pluginReasons.get(name);
}
