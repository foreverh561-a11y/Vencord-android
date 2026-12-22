/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { build } from "esbuild";
import { readdir, readFile } from "fs/promises";

import { getPluginTarget } from "../utils.mjs";
import { getAndroidExclusion } from "./androidPlugins.mjs";
import { commonOpts, commonRendererPlugins, globPlugins, resolvePluginName } from "./common.mjs";

async function registry(kind) {
    const { metafile: { inputs } } = await build({
        ...commonOpts,
        entryPoints: ["~plugins"],
        plugins: [globPlugins(kind), ...commonRendererPlugins],
        write: false,
        metafile: true,
        logLevel: "silent",
        outfile: "registry.js"
    });
    return {
        entries: new Set(inputs["import-plugins:~plugins"].imports
            .filter(i => i.path.startsWith("src/plugins/"))
            .map(i => i.original)),
        sources: Object.keys(inputs)
    };
}

test("Android includes the upstream manager, APIs, settings and browser-compatible plugin sources", async t => {
    const { entries, sources } = await registry("android");
    const omitted = [];
    const names = new Set();
    assert.ok(sources.includes("src/api/PluginManager.ts"));
    assert.ok(sources.includes("src/components/settings/tabs/plugins/index.tsx"));
    for (const dir of ["plugins/_api", "plugins/_core", "plugins"]) {
        const root = `src/${dir}`;
        for (const file of await readdir(root, { withFileTypes: true })) {
            if (/^[_.]/.test(file.name) || file.name === "index.ts") continue;
            const name = await resolvePluginName(root, file);
            assert.ok(!names.has(name), `Duplicate plugin name: ${name}`);
            names.add(name);
            const reason = getAndroidExclusion(name, getPluginTarget(file.name));
            const path = `./${dir}/${file.name.replace(/\.tsx?$/, "")}`;
            assert.equal(entries.has(path), !reason, name);
            if (reason) {
                const prefix = `${root}/${file.name}${file.isDirectory() ? "/" : ""}`;
                assert.ok(!sources.some(s => s.startsWith(prefix)), `Indirect import of ${name}`);
                omitted.push(`| ${name} | ${reason} |`);
            }
        }
    }
    assert.ok(!sources.some(s => s.startsWith("src/userplugins/")));
    assert.equal(entries.size + omitted.length, names.size);
    for (const path of ["_core/settings", "_api/commands", "noDeepLinks.web", "webKeybinds.web", "voiceMessages"])
        assert.ok(entries.has(`./plugins/${path}`), path);

    const docs = await readFile("android/PLUGINS.md", "utf8");
    assert.deepEqual(docs.split("\n").filter(line => line.startsWith("| ")).slice(2), omitted.sort());
    t.diagnostic(`${entries.size} included, ${omitted.length} excluded`);
});

test("Android restrictions leave the upstream web registry intact", async () => {
    const { entries } = await registry("web");
    for (const path of ["reviewDB", "openInApp", "webPWA.browser", "webScreenShare.browser"])
        assert.ok(entries.has(`./plugins/${path}`), path);
    assert.ok(!entries.has("./plugins/directFileDownload.desktop"));
});
