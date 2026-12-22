/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import assert from "node:assert/strict";

import { build } from "esbuild";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import puppeteer from "puppeteer-core";

const executablePath = process.env.CHROME_PATH ?? ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
assert.ok(executablePath, "Set CHROME_PATH to a Chrome or Chromium executable");
const bundle = await readFile("dist/android/vencord.js", "utf8");

// Preserve the module factory and layout shapes the original Webpack and Settings patches match.
const fixture = `<!doctype html><script>
    function require(id) {
        const module = require.c[id] = {exports:{}};
        require.m[id](module, module.exports, require);
        return module.exports;
    }
    require.c = {};
    require.m = {
        1(module) {
            const root = { key: "$Root", buildLayout: () => [{ key: "billing_section" }] };
            module.exports = root.buildLayout().map(section => section);
        }
    };
    require.p = "/assets/";
    window.sections = require(1);
</script><iframe src="/frame"></iframe>`;

function installHost(preferences) {
    window.preferences = preferences;
    window.opened = [];
    window.VencordAndroid = {
        postMessage(data) {
            const { id, action, key, value } = JSON.parse(data);
            if (action === "open") window.opened.push(value);
            else if (action === "write") preferences[key] = value;
            else if (action !== "read") throw new Error("Unexpected Android bridge action");
            const reply = { id, ok: true, value: action === "read" ? preferences[key] ?? null : null };
            queueMicrotask(() => this.onmessage({ data: JSON.stringify(reply) }));
        }
    };
}

const browser = await puppeteer.launch({
    executablePath,
    pipe: true,
    args: ["--host-resolver-rules=MAP * ~NOTFOUND", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
});

try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    await page.setOfflineMode(true);
    await page.setRequestInterception(true);
    page.on("request", request => {
        if (!request.isNavigationRequest()) return request.abort();
        const body = request.url() === "https://discord.com/app" ? fixture : "<!doctype html>";
        const headers = { "Content-Security-Policy": "style-src 'self' 'unsafe-inline'" };
        return request.respond({ contentType: "text/html", body, headers });
    });

    await page.evaluateOnNewDocument(`if (self === top) window.__vcInstall = ${bundle};`);
    async function load(preferences = {}) {
        const settings = preferences["vencord.settings"] ?? null;
        const { identifier } = await page.evaluateOnNewDocument(
            `(${installHost})(${JSON.stringify(preferences)});
            if (self === top) { try { window.__vcInstall(${JSON.stringify(settings)}); } finally { delete window.__vcInstall; } }`
        );
        await page.goto("https://discord.com/app");
        assert.deepEqual(errors, []);
        return identifier;
    }

    const firstLoad = await load();
    const startup = await page.evaluate(() => ({
        required: Vencord.Plugins.plugins.Settings.required,
        excluded: "OpenInApp" in Vencord.Plugins.plugins,
        hooked: Vencord.Webpack.wreq === window.require,
        sections: window.sections.map(section => section.key),
        tabs: window.sections[0].buildLayout?.().map(tab => tab.key),
        css: document.querySelector("#vencord-css-core").sheet.cssRules.length,
        plugins: Object.keys(Vencord.Plugins.plugins).length,
        enabled: Vencord.Plugins.isPluginEnabled("AlwaysExpandRoles")
    }));
    assert.equal(startup.required, true);
    assert.equal(startup.excluded, false);
    assert.equal(startup.hooked, true);
    assert.deepEqual(startup.sections, ["vencord_section", "billing_section"]);
    assert.deepEqual(startup.tabs.slice(0, 3), ["vencord_main", "vencord_plugins", "vencord_themes"]);
    assert.ok(!startup.tabs.includes("vencord_cloud"));
    assert.equal(await page.evaluate(() => Vencord.openPlugins()), false);
    assert.ok(startup.css > 0);
    assert.equal(startup.enabled, false);

    // Exercise the real Chromium recorder and decoder with a synthetic microphone.
    const recording = await build({
        entryPoints: ["src/plugins/voiceMessages/startWebRecording.ts"],
        bundle: true, format: "iife", globalName: "RecorderTest", write: false
    });
    await page.addScriptTag({ content: recording.outputFiles[0].text });
    const voice = await page.evaluate(async () => {
        const { recorder, chunks, error } = await RecorderTest.startWebRecording({ echoCancellation: true }, { current: false });
        if (error) throw new Error(error);
        const stopped = new Promise(resolve => recorder.onstop = resolve);
        await new Promise(resolve => setTimeout(resolve, 650));
        recorder.pause();
        recorder.resume();
        recorder.stop();
        await stopped;
        recorder.stream.getTracks().forEach(t => t.stop());
        const result = await RecorderTest.finishWebRecording(chunks, recorder.mimeType);
        const decoded = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await result.arrayBuffer());
        return { duration: decoded.duration, type: result.type, released: !recorder.stream.active };
    });
    assert.ok(voice.duration > 0);
    assert.ok(voice.type.startsWith("audio/ogg"));
    assert.ok(voice.released);

    await page.evaluate(() => {
        document.body.insertAdjacentHTML("beforeend", `
            <div class="base_test"><aside class="sidebar_test"></aside><section class="chat_test">
            <span class="username_test">ℬ𝓑</span><div class="membersWrap_test"></div>
            <form><div contenteditable="true" role="textbox" data-slate-editor="true">draft</div>
            <div class="buttons_test"></div></form></section></div>
            <button class="vc-tooltip-test" aria-label="Info">Info</button>`);
        window.enterCount = 0;
        document.querySelector("[data-slate-editor]").onkeydown = e => {
            if (e.key === "Enter") window.enterCount++;
        };
    });
    await page.waitForSelector("[data-vc-fallback]");
    await page.click("[data-vc-fallback]");
    assert.equal(await page.evaluate(() => window.enterCount), 1);
    await page.evaluate(() => {
        const send = document.createElement("button");
        send.type = "submit";
        send.onclick = e => {
            e.preventDefault();
            window.enterCount++;
        };
        document.querySelector(".buttons_test").append(send);
    });
    await page.waitForSelector("[data-vc-fallback]", { hidden: true });
    await page.click("button[type=submit]");
    assert.equal(await page.evaluate(() => window.enterCount), 2);
    assert.equal(await page.evaluate(async () => {
        const fonts = await document.fonts.load("16px DisplayMath", "ℬ𝓑");
        return fonts.length && getComputedStyle(document.querySelector(".username_test")).fontFamily.includes("DisplayMath");
    }), true);
    await page.setViewport({ width: 550, height: 500 });
    await page.evaluate(() => Vencord.resizeDesktop(550));
    await page.waitForSelector(".vc-android-nav", { visible: true });
    await page.click(".vc-android-nav");
    assert.ok(await page.$(".vc-android-nav-open"));
    await page.setViewport({ width: 1200, height: 800 });
    await page.evaluate(() => Vencord.resizeDesktop(1200));
    await page.waitForSelector(".vc-android-nav", { hidden: true });
    assert.equal(await page.$eval("[data-slate-editor]", el => el.textContent), "draft");
    assert.equal(await page.evaluate(() => window.enterCount), 2);
    const press = type => page.$eval(".vc-tooltip-test", (el, type) => {
        el.dispatchEvent(new PointerEvent(type, { pointerType: "touch", isPrimary: true, bubbles: true }));
    }, type);
    await press("pointerdown");
    await page.waitForSelector(".vc-android-held", { timeout: 2000 });
    await press("pointercancel");
    assert.equal(await page.$(".vc-android-held"), null);
    console.log("Voice capture, Opus preview decoding, font, touch, resizing and send checks passed.");

    const css = ":root { --android-test: saved; }";
    const preferences = await page.evaluate(async css => {
        Vencord.Settings.plugins.AlwaysExpandRoles.enabled = true;
        await VencordNative.themes.uploadTheme("tablet.css", ":root { --tablet-theme: active; }");
        Vencord.Settings.enabledThemes = ["tablet.css"];
        await VencordNative.quickCss.set(css);
        return window.preferences;
    }, css);
    assert.equal(JSON.parse(preferences["vencord.settings"]).plugins.AlwaysExpandRoles.enabled, true);
    assert.equal(preferences["vencord.quickCss"], css);
    const readCss = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--android-test").trim());
    assert.equal(await readCss(), "saved");
    const themeActive = () => getComputedStyle(document.documentElement).getPropertyValue("--tablet-theme").trim() === "active";
    await page.waitForFunction(themeActive, { timeout: 3000 });
    await page.removeScriptToEvaluateOnNewDocument(firstLoad);
    await load(preferences);
    assert.equal(await page.evaluate(() => Vencord.WebpackPatcher.patches.some(p => p.plugin === "AlwaysExpandRoles")), true);
    assert.equal(await readCss(), "saved");
    await page.waitForFunction(themeActive, { timeout: 3000 });

    const open = url => page.evaluate(url => VencordNative.native.openExternal(url), url);
    await assert.rejects(open("javascript:void(0)"), /Only HTTPS/);
    await assert.rejects(open("http://example.org"), /Only HTTPS/);
    await open("https://example.org");
    assert.deepEqual(await page.evaluate(() => window.opened), ["https://example.org/"]);

    const skipped = () => "VencordAndroid" in window && !("Vencord" in window) && !("VencordNative" in window);
    const frame = page.frames().find(f => f.url() === "https://discord.com/frame");
    assert.ok(frame);
    assert.ok(await frame.evaluate(skipped));
    await page.goto("https://example.org/app");
    assert.ok(await page.evaluate(skipped));
    assert.deepEqual(errors, []);
    console.log(`Android offline browser checks passed (${startup.plugins} plugins registered).`);
} finally {
    await browser.close();
}
