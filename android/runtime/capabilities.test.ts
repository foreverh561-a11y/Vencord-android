// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAndroidCapabilities } from "./capabilities";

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
