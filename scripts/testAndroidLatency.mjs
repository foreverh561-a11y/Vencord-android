/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import assert from "node:assert/strict";

import { build } from "esbuild";
import { existsSync } from "fs";
import puppeteer from "puppeteer-core";

// Render the plugin in real React with an offline stand-in for Discord's Tooltip and stores.
const fixture = `
    import { createRoot } from "react-dom/client";
    import plugin from "./src/plugins/messageLatency";
    const message = { id: "3333", nonce: "1000", author: { id: "user" } };
    const root = createRoot(document.getElementById("root"));
    window.settings = plugin.settings;
    root.render(plugin.Tooltip()({ message }));
`;
const common = `
    import { useState, useSyncExternalStore } from "react";
    export { useEffect, useRef, useState } from "react";
    export const SnowflakeUtils = { extractTimestamp: Number };
    export const AuthenticationStore = { getId: () => "me" };
    export const Devs = {};
    export const isNonNullish = value => value != null;
    export const OptionType = {};
    export function definePluginSettings(definition) {
        const listeners = new Set();
        const store = Object.fromEntries(Object.entries(definition).map(([k, v]) => [k, v.default]));
        let version = 0;
        return {
            store,
            set(k, v) {
                store[k] = v;
                version++;
                listeners.forEach(update => update());
            },
            use() {
                useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn); }, () => version);
                return store;
            }
        };
    }
    export function Tooltip({ children, text, position, forceOpen, allowOverflow }) {
        const [hover, setHover] = useState(false);
        if (position !== "top" || allowOverflow !== false) throw Error("Unbounded tooltip");
        return <>
            {children({ onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onClick: () => setHover(false) })}
            {(hover || forceOpen) && <span role="tooltip">{text}</span>}
        </>;
    }
    export default Object.assign(plugin => plugin, { wrap: Component => props => <Component {...props} /> });
`;

const result = await build({
    stdin: { contents: fixture, resolveDir: process.cwd() },
    bundle: true, write: false, jsx: "automatic",
    define: { IS_ANDROID: "true" },
    plugins: [{
        name: "discord-fixture",
        setup(build) {
            build.onResolve({ filter: /^@(api|webpack|components|utils)\// }, () => ({ path: "discord", namespace: "fixture" }));
            build.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: common, loader: "jsx", resolveDir: process.cwd() }));
        }
    }]
});

const executablePath = process.env.CHROME_PATH ?? ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
const browser = await puppeteer.launch({ executablePath, pipe: true, args: ["--host-resolver-rules=MAP * ~NOTFOUND"] });
try {
    const page = await browser.newPage();
    await page.setOfflineMode(true);
    await page.setViewport({ width: 360, height: 310, hasTouch: true });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setContent('<div id="root" style="margin:40px"></div>');
    await page.addScriptTag({ content: result.outputFiles[0].text });
    const icon = 'svg[role="button"]';
    const show = delay => page.waitForFunction(delay =>
        document.querySelector('[role="tooltip"]')?.textContent === `This message was sent with a delay of ${delay}.`, { timeout: 3000 }, delay);
    const closed = () => page.waitForSelector('[role="tooltip"]', { hidden: true, timeout: 3000 });
    const set = (key, value) => page.evaluate((k, v) => window.settings.set(k, v), key, value);
    await page.waitForSelector(icon, { timeout: 3000 });
    for (const [width, height] of [[360, 310], [640, 440], [1280, 800]]) {
        await page.setViewport({ width, height, hasTouch: true });
        await page.tap(icon);
        await show("2 seconds");
        assert.equal(await page.$eval(icon, svg => svg.getAttribute("aria-expanded")), "true");
        await set("showMillis", true);
        await show("2 seconds and 333 milliseconds");
        await page.tap(icon);
        await closed();
        await page.tap(icon);
        await show("2 seconds and 333 milliseconds");
        await page.touchscreen.tap(10, 10);
        await closed();
        await page.hover(icon);
        await show("2 seconds and 333 milliseconds");
        await set("showMillis", false);
        await show("2 seconds");
        await page.mouse.move(10, 10);
        await closed();
    }
    await set("latency", 5);
    await page.waitForSelector(icon, { hidden: true, timeout: 3000 });
    await set("latency", 2);
    await page.waitForSelector(icon, { timeout: 3000 });
    assert.deepEqual(errors, []);
    console.log("MessageLatency React checks passed for touch, hover, dismissal and live settings.");
} finally {
    await browser.close();
}
