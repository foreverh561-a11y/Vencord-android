/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const migrationKey = "vc-android-native-send-button-v1";

/** Opt in to Discord's own send control once per local WebView profile.
 * Never override a later manual change, or toggle an unknown store value.
 */
export async function initializeAndroidSendButton(
    storage: Pick<Storage, "getItem" | "setItem">,
    getEnabled: () => boolean | undefined,
    toggle: () => unknown
) {
    if (storage.getItem(migrationKey) === "done") return false;
    const enabled = getEnabled();
    if (typeof enabled !== "boolean") return false;
    if (!enabled) await toggle();
    if (getEnabled() !== true) return false;
    storage.setItem(migrationKey, "done");
    return true;
}
