/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Install the synchronous settings API before the plugin graph evaluates.
import "./VencordNative";

import displayMath from "file://../fonts/DisplayMath.woff?base64";

const fontBytes = Uint8Array.from(atob(displayMath), c => c.charCodeAt(0));
document.fonts.add(new FontFace("DisplayMath", fontBytes, {
    unicodeRange: "U+2100-214F, U+1D400-1D7FF"
}));

export * from "../../src/Vencord";
export { closeNavigation, resizeDesktop } from "./touch-ui.js";

import { openSettingsTabModal, PluginsTab } from "@components/settings";
import { onceReady } from "@webpack";

let ready = false;
onceReady.then(() => ready = true);

export function openPlugins() {
    if (!ready) return false;
    openSettingsTabModal(PluginsTab);
    return true;
}
