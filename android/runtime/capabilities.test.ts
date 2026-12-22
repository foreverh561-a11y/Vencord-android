/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { createAndroidCapabilities } from "./capabilities";
import { createPreferences, validateBackup } from "./preferences";

function fixture() {
    const values = new Map<string, string>();
    const opened: string[] = [];
    const api = createAndroidCapabilities({
        async readPreference(key) { return values.get(key) ?? null; },
        async writePreference(key, value) { values.set(key, value); },
        async openHttpsUrl(url) { opened.push(url); }
    });
    return { api, values, opened };
}

test("settings round trip and invalid JSON fallback", async () => {
    const { api, values } = fixture();
    const valid = (v: unknown): v is { enabled: boolean } =>
        typeof v === "object" && v !== null && "enabled" in v && typeof v.enabled === "boolean";
    await api.writeSettings({ enabled: true });
    assert.deepEqual(await api.readSettings({ enabled: false }, valid), { enabled: true });
    values.set("vencord.settings", "{");
    assert.deepEqual(await api.readSettings({ enabled: false }, valid), { enabled: false });
});

test("quick CSS round trip", async () => {
    const { api } = fixture();
    assert.equal(await api.readQuickCss(), "");
    await api.writeQuickCss("body { color: red; }");
    assert.equal(await api.readQuickCss(), "body { color: red; }");
});

test("external URL restrictions", async () => {
    const { api, opened } = fixture();
    await assert.rejects(api.openExternal("javascript:alert(1)"));
    await assert.rejects(api.openExternal("https://user:pass@example.com"));
    await api.openExternal("https://example.com");
    assert.deepEqual(opened, ["https://example.com/"]);
});

test("plugins see their initial settings synchronously and edits survive the next document", async () => {
    const { api, values } = fixture();
    const initial = { plugins: { Settings: { enabled: true, settingsLocation: "top" } } };
    const { settings } = createPreferences(api, JSON.stringify(initial));
    assert.deepEqual(settings.get(), initial);

    const edited = { ...settings.get(), useQuickCss: false };
    await settings.set(edited);
    const afterReload = createPreferences(api, values.get("vencord.settings")!);
    assert.deepEqual(afterReload.settings.get(), edited);
});

test("corrupt snapshots cannot break the settings default merge", () => {
    const { api } = fixture();
    for (const raw of [
        null, "{", "[]", "null", "5", '{"plugins":{"Settings":false}}',
        '{"themeLinks":[null]}', '{"uiElements":1}', '{"cloud":[]}', '{"notifications":"off"}'
    ]) {
        assert.deepEqual(createPreferences(api, raw).settings.get(), {});
    }
});

test("QuickCSS publishes only successful changes and preserves the previous value on failure", async () => {
    const { api, values } = fixture();
    const { quickCss } = createPreferences(api, null);
    const changes: string[] = [];
    const css = "body { color: blue; }";
    quickCss.addChangeListener(value => changes.push(value));
    await quickCss.set(css);
    assert.equal(values.get("vencord.quickCss"), css);
    api.writeQuickCss = async () => { throw new Error("Write failed"); };
    await assert.rejects(quickCss.set(""), /Write failed/);
    assert.equal(await quickCss.get(), css);
    assert.deepEqual(changes, [css]);
});

test("backup validation checks both preferences and uses the host's UTF-8 size limit", () => {
    assert.doesNotThrow(() => validateBackup({ themeLinks: [] }, "é".repeat(512 * 1024)));
    assert.throws(() => validateBackup({ plugins: "invalid" }, ""), TypeError);
    assert.throws(() => validateBackup({}, null), TypeError);
    assert.throws(() => validateBackup({}, "é".repeat(512 * 1024 + 1)), RangeError);
    assert.throws(() => validateBackup({ themeLinks: ["a".repeat(1024 * 1024)] }, ""), RangeError);
});
