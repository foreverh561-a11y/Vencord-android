/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { Settings } from "@api/Settings";

import { AndroidCapabilities, parseSettings } from "./capabilities";

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Vencord fills missing defaults in place. Reject incompatible containers
// before mergeDefaults or the settings proxy can fail during startup.
function isAndroidSettings(value: unknown): value is Partial<Settings> {
    if (!isRecord(value)) return false;
    for (const section of ["notifications", "cloud", "uiElements", "plugins"]) {
        if (section in value && !isRecord(value[section])) return false;
    }
    if (isRecord(value.plugins) && !Object.values(value.plugins).every(isRecord)) return false;
    if (isRecord(value.uiElements) && !Object.values(value.uiElements).every(isRecord)) return false;
    for (const key of ["themeLinks", "enabledThemes"]) {
        const entries = value[key];
        if (key in value && !(Array.isArray(entries) && entries.every(v => typeof v === "string"))) return false;
    }
    return !("useQuickCss" in value) || typeof value.useQuickCss === "boolean";
}

// Validate both values before mutating PlainSettings or saving either preference.
export function validateBackup(settings: unknown, quickCss: unknown) {
    if (!isAndroidSettings(settings) || typeof quickCss !== "string")
        throw new TypeError("Invalid Vencord settings backup");
    const encoder = new TextEncoder();
    if ([JSON.stringify(settings), quickCss].some(value => encoder.encode(value).length > 1024 * 1024))
        throw new RangeError("Settings and QuickCSS can each be at most 1 MiB.");
}

export function createPreferences(android: AndroidCapabilities, initialSettings: string | null): Pick<typeof VencordNative, "settings" | "quickCss"> {
    let settings = parseSettings(initialSettings, {}, isAndroidSettings);
    const cssListeners = new Set<(css: string) => void>();

    return {
        settings: {
            get: () => settings as Settings,
            async set(next) {
                if (!isAndroidSettings(next)) throw new TypeError("Invalid Vencord settings");
                await android.writeSettings(next);
                settings = next;
            },
            async openFolder() {
                throw new Error("Android preferences are private to the app.");
            }
        },
        quickCss: {
            get: android.readQuickCss,
            async set(css) {
                if (typeof css !== "string") throw new TypeError("QuickCSS must be a string");
                await android.writeQuickCss(css);
                cssListeners.forEach(listener => listener(css));
            },
            addChangeListener(cb) {
                cssListeners.add(cb);
            },
            // Theme changes use SettingsStore listeners on web.
            addThemeChangeListener() { },
            async openFile() {
                throw new Error("Use the Android QuickCSS editor.");
            },
            async openEditor() {
                // React and the modal APIs become available after Webpack initialises.
                const { openQuickCssEditor } = require("@components/settings/AndroidTextEditor");
                await openQuickCssEditor();
            },
            getEditorTheme: () => matchMedia("(prefers-color-scheme: light)").matches ? "vs-light" : "vs-dark"
        }
    };
}
