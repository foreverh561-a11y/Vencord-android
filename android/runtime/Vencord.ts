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
export { androidLayoutReport, closeNavigation, resizeDesktop } from "./touch-ui.js";

import { openSettingsTabModal, PluginsTab } from "@components/settings";
import { onceReady } from "@webpack";
import { AccessibilityStore, FluxDispatcher } from "@webpack/common";

import { initializeAndroidSendButton } from "./sendButton";

let ready = false;
onceReady.then(() => {
    ready = true;
    // Migrate existing installations once, then respect the user's native
    // accessibility setting on subsequent launches.
    void initializeAndroidSendButton(
        localStorage,
        () => (AccessibilityStore as unknown as { readonly isSubmitButtonEnabled?: boolean } | undefined)?.isSubmitButtonEnabled,
        () => FluxDispatcher.dispatch({ type: "ACCESSIBILITY_SUBMIT_BUTTON_TOGGLE" })
    ).catch(() => { /* Native settings remain available if Discord changes its store. */ });
});
export { initializeAndroidSendButton } from "./sendButton";

// Return only a coarse readiness state, never account or message data.
export function androidStartupState() {
    const visible = (el: Element | null) => Boolean(el?.getClientRects().length);
    if (/^\/(login|register|verify|mfa|oauth2)(\/|$)/.test(location.pathname) &&
        visible(document.querySelector('input, button, [role="button"]'))) return "auth";
    if (visible(document.querySelector('input[type="password"], input[autocomplete="one-time-code"]'))) return "auth";
    const shell = document.querySelector('[class^="base_"], [class*=" base_"]');
    const content = shell?.querySelector('[class^="page_"], [class*=" page_"], [class^="chat_"], [class*=" chat_"], [class^="sidebar_"], [class*=" sidebar_"]');
    if (ready && visible(content ?? null)) return "ready";
    return ready ? "connecting" : document.readyState === "loading" ? "connecting" : "plugins";
}
export { androidPluginSupport } from "../../src/components/settings/tabs/plugins/androidSupport";

export function openPlugins() {
    if (!ready) return false;
    openSettingsTabModal(PluginsTab);
    return true;
}
