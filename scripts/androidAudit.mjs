/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { readdir, readFile, writeFile } from "fs/promises";

import { getAndroidExclusion } from "./build/androidPlugins.mjs";
import { resolvePluginName } from "./build/common.mjs";
import { getPluginTarget } from "./utils.mjs";

const tests = new Map([
    ["Settings", "Offline Webpack section injection and preference reload tested. Live Discord UI pending."],
    ["AlwaysExpandRoles", "Activation and patch registration tested after reload. Live profile behavior pending."],
    ["MessageLatency", "Touch, hover and live formatting exercised with fixture stores. Live tooltip pending."],
    ["VoiceMessages", "Recorder, Opus and simulated DM, group and guild delivery tested. Live upload and device routing pending."],
    ["VoiceDownload", "Android export supports Discord CDN attachments up to 4 MiB. Live CDN access and picker pending."]
]);
const risks = [
    [/navigator\.clipboard|copyToClipboard/, "clipboard"],
    [/saveFile|chooseFile|download=|\.download\s*=/, "file handling"],
    [/contextMenus|onContextMenu|ContextMenu/, "context menu"],
    [/Tooltip|onMouseEnter|:hover/, "hover or tooltip"],
    [/keydown|keyup|Keybind/, "keyboard"],
    [/showNotification/, "notifications"],
    [/openModal|ModalRoot/, "modal geometry"],
    [/AudioContext|MediaRecorder|new Audio\(/, "audio"],
    [/DiscordNative|VencordNative|IS_DISCORD_DESKTOP/, "desktop API branch"],
    [/fetch\(/, "network and CSP"],
    [/patches:/, "live Webpack patch"]
];
const rows = [];
for (const folder of ["_core", "_api", ""]) {
    const root = "src/plugins" + (folder && "/" + folder);
    for (const entry of await readdir(root, { withFileTypes: true })) {
        if (/^[_.]/.test(entry.name) || entry.name === "index.ts") continue;
        const name = await resolvePluginName(root, entry);
        const excluded = getAndroidExclusion(name, getPluginTarget(entry.name));
        const path = root + "/" + entry.name;
        const files = entry.isDirectory() ? (await readdir(path, { recursive: true })).filter(f => /\.(tsx?|css)$/.test(f)).map(f => path + "/" + f) : [path];
        const source = (await Promise.all(files.map(f => readFile(f, "utf8")))).join("\n");
        const areas = risks.filter(([pattern]) => pattern.test(source)).map(([, area]) => area);
        const status = excluded ? "Unsupported" : tests.has(name) ? "Partially compatible" : "Untested";
        const reason = excluded || tests.get(name) || (name === "QuickReply" ? "Android touch controls added; live reply/edit and keyboard behavior pending." : "Needs Android verification of " + (areas.join(", ") || "plugin behavior in a live session") + ".");
        rows.push(`| [${name}](../${path}) | ${status} | ${reason} |`);
    }
}
const report = `# Android plugin audit

All ${rows.length} stock definitions including core and API modules. Fully compatible requires end-to-end device verification. None are certified at that level. Partially compatible indicates limited functionality or fixture evidence. Untested entries are bundled, with areas for review inferred from source references. Unsupported modules are excluded with their build policy reason. Regenerate with \`node scripts/androidAudit.mjs\`.

| Plugin and source | Status | Evidence or remaining checks |
| --- | --- | --- |
${rows.sort().join("\n")}
`;
await writeFile("android/AUDIT.md", report);
