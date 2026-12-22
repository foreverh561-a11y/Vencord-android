/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// @ts-check
import { build } from "esbuild";
import { copyFile, mkdir, writeFile } from "fs/promises";

import { BUILD_TIMESTAMP, commonOpts, commonRendererPlugins, gitHash, globPlugins, IS_DEV, stringifyValues, VERSION } from "./common.mjs";

const { outputFiles } = await build({
    ...commonOpts,
    entryPoints: ["android/runtime/Vencord.ts"],
    plugins: [globPlugins("android"), ...commonRendererPlugins],
    target: "chrome120",
    format: "iife",
    globalName: "Vencord",
    banner: { js: `// Vencord Android ${gitHash} (GPL-3.0-or-later)` },
    outfile: "vencord.js",
    sourcemap: false,
    legalComments: "inline",
    write: false,
    define: stringifyValues({
        IS_ANDROID: true,
        IS_WEB: true,
        IS_EXTENSION: false,
        IS_USERSCRIPT: false,
        IS_STANDALONE: true,
        IS_DEV,
        IS_REPORTER: false,
        IS_ANTI_CRASH_TEST: false,
        IS_DISCORD_DESKTOP: false,
        IS_VESKTOP: false,
        IS_UPDATER_DISABLED: true,
        VERSION,
        BUILD_TIMESTAMP
    })
});

// Native supplies the initial settings synchronously, before Discord creates its Webpack runtime.
const js = outputFiles.find(f => f.path.endsWith(".js"))?.text;
const css = outputFiles.find(f => f.path.endsWith(".css"))?.text;
if (!js || !css) throw new Error("Missing Vencord renderer assets");
const bundle = `(function (__vcInitialSettings) {
    if (window !== window.top || location.origin !== "https://discord.com" || window.Vencord) return;
    const __vcRendererCss = ${JSON.stringify(css)};
    ${js}
    window.Vencord = Vencord;
})`;

await mkdir("dist/android", { recursive: true });
await writeFile("dist/android/vencord.js", bundle);
await copyFile("LICENSE", "dist/android/LICENSE");
await copyFile("android/fonts/OFL.txt", "dist/android/OFL.txt");
