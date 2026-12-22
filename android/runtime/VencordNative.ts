/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import gitRemote from "~git-remote";

import { webThemes } from "../../browser/themes";
import { host, initialSettings, rendererCss } from "./bridge";
import { createAndroidCapabilities } from "./capabilities";
import { createPreferences } from "./preferences";

const android = createAndroidCapabilities(host);

async function updateUnavailable() {
    return { ok: false as const, error: "Install a new APK to update Vencord Android." };
}

window.VencordNative = {
    ...createPreferences(android, initialSettings),
    themes: webThemes,
    native: {
        getVersions: () => ({}),
        supportsWindowsMaterial: () => android.supportsWindowsMaterial,
        openExternal: android.openExternal,
        getRendererCss: async () => rendererCss,
        // Styles ship inside the APK and cannot change until an app update.
        onRendererCssUpdate() { }
    },
    updater: {
        getRepo: async () => ({ ok: true, value: "https://github.com/" + gitRemote }),
        getUpdates: updateUnavailable,
        fetchUpdate: updateUnavailable,
        applyUpdate: updateUnavailable
    },
    csp: {
        isDomainAllowed: async () => false,
        removeOverride: async () => false,
        requestAddOverride: async () => "cancelled"
    },
    pluginHelpers: {}
};
