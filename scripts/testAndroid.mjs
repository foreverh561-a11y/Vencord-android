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
        3(module) { module.exports = window.testReact; },
        4(module) {
            module.exports = function ComboBox(props) {
                const { showChevronButton: a, selectOnBlur: b, maxOptionsVisible: c, onQueryChange: d } = props;
                window.combo = props;
                return null;
            };
        },
        2(module) {
            const b = { default: { getSuperProperties: () => ({ os: "Linux", browser: "Chrome", device: "", build: 123 }) } };
            const t = "active", Y = {};
            Y.handleIdentify=()=>({properties:{...b.default.getSuperProperties(),client_app_state:t,is_fast_connect:!1,gateway_connect_reasons:[]}});
            module.exports = Y;
        },
        1(module) {
            const root = { key: "$Root", buildLayout: () => [{ key: "billing_section" }] };
            module.exports = root.buildLayout().map(section => section);
        }
    };
    require.p = "/assets/";
    window.sections = require(1);
    window.gateway = require(2);
</script><iframe src="/frame"></iframe>`;

function installHost(preferences) {
    window.originalMark = performance.mark;
    window.originalStringify = JSON.stringify;
    window.preferences = preferences;
    window.opened = [];
    window.serviceCalls = [];
    window.VencordAndroid = {
        postMessage(data) {
            const { id, action, key, value } = JSON.parse(data);
            if (["save", "copy", "notice", "control"].includes(action)) window.serviceCalls.push({ action, key, value });
            else if (action === "open") window.opened.push(value);
            else if (action === "write") preferences[key] = value;
            else if (action !== "read") throw new Error("Unexpected Android bridge action");
            const reply = { id, ok: true, value: action === "read" ? preferences[key] ?? null : action === "control" && key === "info" ? "1.15.23-android.test" : null };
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
    await page.setViewport({ width: 1280, height: 720, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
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
    const identity = await page.evaluate(() => {
        const normal = window.gateway.handleIdentify().properties;
        const before = window.originalStringify;
        if (window.originalMark !== performance.mark) throw Error("Unexpected startup instrumentation");
        const agent = navigator.userAgent;
        performance.mark("FastConnect-identify-handler-running");
        const resume = JSON.stringify({ op: 6, d: { seq: 9 } });
        const fast = JSON.parse(JSON.stringify({ op: 2, d: {
            properties: { browser: "Chrome", os: "Linux", is_fast_connect: true, build: 123 }
        } })).d.properties;
        return { normal, fast, resume, restored: before === JSON.stringify, sameAgent: agent === navigator.userAgent };
    });
    for (const props of [identity.normal, identity.fast]) {
        assert.equal(props.os, "Linux");
        assert.equal(props.browser, "Chrome");
        assert.ok(!props.device);
        assert.equal(props.build, 123);
    }
    assert.equal(identity.resume, JSON.stringify({ op: 6, d: { seq: 9 } }));
    assert.ok(identity.restored && identity.sameAgent);
    console.log("Browser identification, resume and user agent preserved.");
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
    assert.ok(startup.tabs.includes("vencord_android"));
    assert.ok(!startup.tabs.includes("vencord_cloud"));
    assert.equal(await page.evaluate(() => Vencord.openPlugins()), false);
    assert.equal(await page.evaluate(() => Vencord.androidStartupState()), "plugins");
    assert.equal(await page.evaluate(() => {
        const field = document.createElement("input");
        field.type = "password";
        document.body.append(field);
        const state = Vencord.androidStartupState();
        field.remove();
        return state;
    }), "auth");
    assert.deepEqual(await page.evaluate(() => ["VoiceMessages", "QuickReply", "MessageLogger"].map(name => Vencord.androidPluginSupport(name).kind)), ["partial", "input", "untested"]);
    assert.equal(await page.evaluate(() => !!Vencord.Plugins.plugins.QuickReply.chatBarButton), true);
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
            <style>
                body { margin: 0; }
                iframe { display: none; }
                .base_test {
                    --custom-app-top-bar-height: 32px;
                    height: 100dvh; display: grid; overflow: hidden; transform: translateZ(0);
                    grid-template-columns: [start] min-content [guildsEnd] min-content [channelsEnd] 1fr [end];
                    grid-template-rows: var(--custom-app-top-bar-height) [titleBarEnd] min-content 1fr [end];
                    grid-template-areas: "titleBar titleBar titleBar" "guildsList notice notice" "guildsList channelsList page";
                }
                .bar_test { grid-area: titleBar; }
                .content_test, .sidebar_test {
                    display: grid; grid-row: titleBarEnd/end; grid-column: start/end;
                    grid-template-rows: subgrid; grid-template-columns: subgrid; min-height: 0;
                }
                .sidebar_test { grid-column: start/channelsEnd; position: relative; width: 320px; overflow: hidden; }
                .panels_test { position: absolute; bottom: 0; width: 100%; height: 52px; }
                .guilds_test, .sidebarList_test { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
                .guilds_test { grid-area: guildsList; width: 72px; margin-bottom: 52px; }
                .sidebarList_test { grid-area: channelsList; width: 248px; container-type: inline-size; }
                @container (max-width: 100px) { .sidebarList_test > * { display: none; } }
                .scrollerBase_test { overflow-y: auto; flex: 1 1 auto; }
                .scrollerBase_test a { display: block; height: 40px; }
                .page_test { grid-area: page; min-width: 0; }
            </style>
            <div class="base_test"><div class="bar_test">Title</div><div class="content_test">
            <aside class="sidebar_test">
                <nav class="guilds_test"><div class="scrollerBase_test" id="servers"></div></nav>
                <div class="sidebarList_test"><div class="scrollerBase_test" id="channels"></div></div>
                <section class="panels_test">Account</section>
            </aside>
            <section class="page_test">
            <span class="username_test">ℬ𝓑</span><div class="membersWrap_test"></div>
            <form><div contenteditable="true" role="textbox" data-slate-editor="true">draft</div>
            <div class="buttons_test"></div></form></section></div></div>
            <button class="vc-tooltip-test" aria-label="Info">Info</button>`);
        for (const id of ["servers", "channels"]) {
            const list = document.getElementById(id);
            list.onclick = e => e.preventDefault();
            for (let i = 0; i < 80; i++) {
                const a = document.createElement("a");
                a.href = "/channels/@me/" + i;
                a.textContent = id + " " + i;
                list.append(a);
            }
        }
        window.enterCount = 0;
        document.querySelector("[data-slate-editor]").onkeydown = e => {
            if (e.key === "Enter") window.enterCount++;
        };
    });
    await page.waitForSelector("[data-vc-compose-input]");
    // No custom send button, even with text in the editor.
    assert.equal(await page.$("[data-vc-fallback], .vc-android-send"), null);
    await page.focus("[data-slate-editor]");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => window.enterCount), 1);
    // The fixture's own Enter handler counts the event; restore its draft
    // so the following responsive-layout tests still exercise actual text.
    await page.evaluate(() => document.querySelector("[data-slate-editor]").textContent = "draft");
    assert.deepEqual(await page.evaluate(async () => {
        const values = new Map();
        const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
        let enabled = false, toggles = 0;
        const init = () => Vencord.initializeAndroidSendButton(storage, () => enabled, () => { enabled = !enabled; toggles++; });
        const first = await init();
        const enabledAfterFirst = enabled;
        enabled = false; // user turns the real accessibility switch off
        const second = await init();
        const unknown = await Vencord.initializeAndroidSendButton({ getItem: () => null, setItem: () => { throw Error("Unexpected migration"); } }, () => undefined, () => { throw Error("Unexpected toggle"); });
        return { first, enabledAfterFirst, second, enabled, toggles, unknown };
    }), { first: true, enabledAfterFirst: true, second: false, enabled: false, toggles: 1, unknown: false });
    await page.evaluate(() => {
        const send = document.createElement("button");
        send.type = "submit";
        send.onclick = e => {
            e.preventDefault();
            window.enterCount++;
        };
        document.querySelector(".buttons_test").append(send);
    });
    assert.equal(await page.$("[data-vc-fallback], .vc-android-send"), null);
    await page.click("button[type=submit]");
    assert.equal(await page.evaluate(() => window.enterCount), 2);
    await page.evaluate(() => {
        const send = document.querySelector("button[type=submit]");
        send.remove();
        document.querySelector("[data-slate-editor]").dispatchEvent(new InputEvent("input", { bubbles: true }));
    });
    assert.equal(await page.$("[data-vc-fallback], .vc-android-send"), null);
    await page.evaluate(() => {
        const send = document.createElement("button");
        send.type = "submit";
        document.querySelector(".buttons_test").append(send);
    });
    assert.equal(await page.evaluate(async () => {
        const fonts = await document.fonts.load("16px DisplayMath", "ℬ𝓑");
        const probe = document.createElement("div");
        probe.innerHTML = '<div class="typing_test"><strong>ℬ𝓑</strong></div><span class="mention">ℬ𝓑</span><div class="placeholder_test">ℬ𝓑</div><div class="markup_test"><span>ℬ𝓑</span><code>code</code></div><div data-slate-editor><span>ℬ𝓑</span></div>';
        document.body.append(probe);
        // Discord's autocomplete and typing status can contain independently
        // styled, deeply nested text rather than username_ elements.
        probe.insertAdjacentHTML("beforeend", '<div class="autocomplete_test"><div role="listbox"><div role="option"><div class="text_test" style="font-family: Arial"><span id="autocomplete-name" style="font-family: Arial; font-weight: 700">ℬ𝓑</span></div></div></div></div><div class="typingText_test"><div><strong id="typing-name" style="font-family: Arial">ℬ𝓑</strong> is typing</div></div><div role="status"><span id="status-name" style="font-family: Arial">ℬ𝓑</span> is typing</div><div role="tooltip"><span id="tooltip-name" style="font-family: Arial">ℬ𝓑</span></div><div class="markup_test"><code><span id="code-name" style="font-family: monospace">ℬ𝓑</span></code></div>');
        const selectors = [".typing_test strong", ".mention", ".placeholder_test", ".markup_test span", "[data-slate-editor] span", "#autocomplete-name", "#typing-name", "#status-name", "#tooltip-name"];
        const ok = fonts.length && getComputedStyle(document.querySelector(".username_test")).fontFamily.includes("DisplayMath")
            && selectors.every(selector => getComputedStyle(probe.querySelector(selector)).fontFamily.includes("DisplayMath"))
            && !getComputedStyle(probe.querySelector("code")).fontFamily.includes("DisplayMath")
            && !getComputedStyle(probe.querySelector("#code-name")).fontFamily.includes("DisplayMath");
        probe.remove();
        return !!ok;
    }), true);
    const resize = async (width, height) => {
        await page.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await page.evaluate(w => Vencord.resizeDesktop(w), width);
        await page.waitForFunction(w => Math.abs(visualViewport.width * visualViewport.scale - w) < 2, {}, width);
        await page.waitForSelector(".vc-android-nav", width < 1000 ? { visible: true } : { hidden: true });
        // Native resize schedules a frame. Existing markers and the viewport
        // can become visible before that frame has reconciled shell geometry.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    const checkDrawer = async () => {
        const geometry = await page.evaluate(() => {
            const rect = selector => document.querySelector(selector).getBoundingClientRect();
            const menu = rect(".vc-android-nav");
            const rail = rect(".guilds_test");
            const channels = rect(".sidebarList_test");
            const panel = rect(".panels_test");
            const { width, height, scale } = visualViewport;
            return {
                menu: menu.width * scale >= 34 && menu.right <= rect(".bar_test").left + 1 && menu.bottom <= rail.top + 1,
                rail: rail.left >= 0 && rail.width * scale >= 54 && rail.right <= channels.left + 1,
                channels: channels.width * scale >= 160 && channels.right <= width + 1,
                height: Math.min(rail.height, channels.height) * scale > 100 && Math.max(rail.bottom, panel.bottom) <= height + 1,
                overlap: channels.bottom > panel.top + 1 || rail.right > panel.left + 1 && rail.bottom > panel.top + 1,
                scale, railRect: rail.toJSON(), channelsRect: channels.toJSON(), panelRect: panel.toJSON(), menuRect: menu.toJSON()
            };
        });
        assert.ok(geometry.menu && geometry.rail && geometry.channels && geometry.height && !geometry.overlap, JSON.stringify(geometry));
    };
    await resize(550, 500);
    await page.tap(".vc-android-nav");
    await checkDrawer();
    await page.mouse.click(510, 160);
    assert.equal(await page.$(".vc-android-nav-open"), null);
    await page.click(".vc-android-nav");
    for (const [width, height] of [[360, 640], [320, 290], [680, 235], [680, 550], [540, 460]]) {
        await resize(width, height);
        await checkDrawer();
    }
    for (const list of ["servers", "channels"]) {
        assert.ok(await page.evaluate(list => {
            const scroller = document.getElementById(list);
            scroller.scrollTop = scroller.scrollHeight;
            const item = scroller.lastElementChild;
            const { x, y, width, height } = item.getBoundingClientRect();
            return scroller.scrollTop > 0 && document.elementFromPoint(x + width / 2, y + height / 2) === item;
        }, list), list);
        await page.click("#" + list + " a:last-child");
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains("vc-android-nav-open")), list === "servers");
    }
    await page.click(".vc-android-nav");
    await page.keyboard.press("Escape");
    assert.equal(await page.$(".vc-android-nav-open"), null);
    await page.click(".vc-android-nav");
    await page.click(".vc-android-nav");
    assert.equal(await page.$(".vc-android-nav-open"), null);
    await page.click(".vc-android-nav");
    // Alternate layouts render the server rail beside the channel sidebar.
    await page.evaluate(() => document.querySelector(".content_test").prepend(document.querySelector(".guilds_test")));
    await page.waitForSelector('[data-vc-sidebar="split"]');
    await checkDrawer();
    assert.equal(await page.evaluate(() => Vencord.closeNavigation()), true);
    assert.equal(await page.evaluate(() => Vencord.closeNavigation()), false);
    await page.evaluate(() => document.querySelector(".sidebar_test").prepend(document.querySelector(".guilds_test")));
    await page.waitForSelector('[data-vc-sidebar="grid"]');
    await page.tap(".vc-android-nav");
    await checkDrawer();
    // Verify the actual floating-window scale and the editor's room with a crowded action bar.
    await resize(420, 640);
    await page.evaluate(() => {
        const row = document.querySelector(".buttons_test");
        for (let i = 0; i < 12; i++) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = "Action " + i;
            row.insertBefore(button, row.lastElementChild);
        }
    });
    await page.waitForSelector("[data-vc-compose-actions]");
    const geometry = await page.evaluate(() => {
        const editor = document.querySelector("[data-slate-editor]").getBoundingClientRect();
        const row = document.querySelector("[data-vc-compose-actions]").getBoundingClientRect();
        return { scale: visualViewport.scale, editorWidth: editor.width, editorBottom: editor.bottom, actionsTop: row.top, windowWidth: visualViewport.width };
    });
    assert.ok(Math.abs(geometry.scale - 1) < .05, JSON.stringify(geometry));
    assert.ok(geometry.editorWidth >= geometry.windowWidth * .6 && geometry.editorBottom <= geometry.actionsTop + 1, JSON.stringify(geometry));
    await page.click(".vc-android-nav");
    await page.evaluate(() => document.querySelector("[data-slate-editor]").focus());
    assert.equal(await page.$(".vc-android-nav-open"), null);
    // Reproduce the reported Android floating-window sequence: keyboard opens,
    // then the first typed character causes a React layout mutation.
    await resize(420, 300);
    const verifyTypingLayout = async () => {
        const state = await page.evaluate(() => {
            const editor = document.querySelector("[data-slate-editor]");
            const sidebar = document.querySelector(".sidebar_test");
            const root = document.documentElement;
            return {
                compact: root.classList.contains("vc-android-compact"),
                open: root.classList.contains("vc-android-nav-open"),
                sidebar: getComputedStyle(sidebar).display,
                rail: document.querySelector(".guilds_test").getBoundingClientRect().width,
                width: editor.getBoundingClientRect().width,
                viewport: visualViewport.width,
                focused: document.activeElement === editor,
                draft: editor.textContent
            };
        });
        assert.ok(state.compact && !state.open && state.sidebar === "none" && state.rail === 0
            && state.width >= state.viewport * .6 && state.focused, JSON.stringify(state));
        return state.draft;
    };
    await page.focus("[data-slate-editor]");
    await page.keyboard.press("End");
    await page.keyboard.type(" IME");
    assert.equal(await verifyTypingLayout(), "draft IME");
    // Discord may temporarily remove the identifying class from the page on
    // the first keystroke. This used to drop compact mode entirely.
    await page.evaluate(() => {
        document.querySelector(".page_test").className = "pendingPage";
        window.dispatchEvent(new Event("resize"));
    });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await verifyTypingLayout(), "draft IME");
    await page.evaluate(() => {
        document.querySelector(".pendingPage").className = "page_test";
        const sidebar = document.querySelector(".sidebar_test");
        const replacement = sidebar.cloneNode(true);
        replacement.removeAttribute("data-vc-sidebar");
        sidebar.replaceWith(replacement);
    });
    await page.keyboard.type(" test");
    assert.equal(await verifyTypingLayout(), "draft IME test");
    // A temporarily mismatched CSS viewport width must not override the native
    // compact decision. This is a separate regression from DOM replacement.
    await page.setViewport({ width: 1100, height: 300, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.evaluate(() => Vencord.resizeDesktop(420));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await verifyTypingLayout(), "draft IME test");
    // V12: nested chat/page names must never steal the outer page's layout
    // marker. Model a real flex chat with a header, scrollable message list
    // and bottom composer instead of checking only the editor's width.
    await resize(420, 320);
    await page.evaluate(() => {
        const outer = document.querySelector(".page_test");
        const style = document.createElement("style");
        style.id = "nested-chat-test-style";
        style.textContent = `
            .page_test, .pendingPage { display: flex; flex-direction: column; min-height: 0; }
            .chat_nested { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; }
            .chatContent_nested { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; }
            #test-chat-header { flex: 0 0 42px; }
            #test-message-history { flex: 1 1 0; min-height: 0; overflow: auto; }
            .chatContent_nested form { flex: 0 0 auto; }
        `;
        document.head.append(style);
        const chat = document.createElement("div");
        chat.className = "chat_nested";
        chat.innerHTML = '<header id="test-chat-header">Channel</header><div class="chatContent_nested"><div id="test-message-history" class="messagesWrapper_fixture">Messages remain visible</div></div>';
        const inner = chat.querySelector(".chatContent_nested");
        const form = outer.querySelector("form");
        // The username fixture belongs in the message list, not above the
        // header; otherwise its line box would invalidate the geometry check.
        chat.querySelector("#test-message-history").append(outer.querySelector(".username_test"));
        outer.append(chat);
        inner.append(form);
        outer.className = "pendingPage";
        form.querySelector("[data-slate-editor]").focus();
    });
    await page.keyboard.press("End");
    await page.keyboard.type(" again");
    const checkHistory = async () => {
        const state = await page.evaluate(() => {
            const outer = document.querySelector(".pendingPage, .page_test");
            const rect = sel => document.querySelector(sel).getBoundingClientRect();
            const header = rect("#test-chat-header"), history = rect("#test-message-history");
            const composer = rect(".chatContent_nested form"), title = rect(".bar_test");
            return {
                markedOuter: outer.hasAttribute("data-vc-content"),
                nestedMarked: !!outer.querySelector("[data-vc-content]"),
                singleMarker: document.querySelectorAll("[data-vc-content]").length === 1,
                navClosed: !document.documentElement.classList.contains("vc-android-nav-open"),
                sidebarHidden: getComputedStyle(document.querySelector(".sidebar_test")).display === "none",
                titleBounded: title.top >= -1 && title.top <= 1 && title.height >= 38 && title.height <= 41,
                headerAtTop: header.top >= title.bottom - 1 && header.top <= title.bottom + 10,
                historyVisible: history.height > 35 && history.top >= header.bottom - 1,
                composerAtBottom: composer.top >= history.bottom - 1 && composer.bottom <= visualViewport.height + 1,
                header: header.toJSON(), history: history.toJSON(), composer: composer.toJSON()
            };
        });
        assert.ok(state.markedOuter && !state.nestedMarked && state.singleMarker && state.navClosed
            && state.sidebarHidden && state.titleBounded && state.headerAtTop && state.historyVisible && state.composerAtBottom, JSON.stringify(state));
    };
    await checkHistory();
    // V13: desktop/theme grid tracks can stretch the app title itself. Model
    // the oversized blank header reported in the Friends floating window.
    await page.evaluate(() => {
        const style = document.createElement("style");
        style.id = "oversized-header-test-style";
        style.textContent = ".base_test { grid-template-rows: [top] minmax(0, 1fr) [titleBarEnd] auto [noticeEnd] minmax(0, 2fr) [end]; } .bar_test { align-self: stretch; height: auto; display: flex; align-items: center; }";
        document.head.append(style);
    });
    for (const [width, height] of [[420, 320], [820, 610], [420, 280]]) {
        await resize(width, height);
        await checkHistory();
    }
    // V14: the outer title is correct, but the inner desktop chat grid
    // can place its header in the last row and collapse the history to zero.
    // Deliberately reproduce that configuration, including an intermediate
    // horizontal body wrapper, and require nonzero scrollable message space.
    await page.evaluate(() => {
        const chat = document.querySelector(".chat_nested");
        const column = chat.querySelector(".chatContent_nested");
        const body = document.createElement("div");
        body.className = "content_chatFixture";
        column.before(body);
        body.append(column);
        const style = document.createElement("style");
        style.id = "collapsed-chat-test-style";
        style.textContent = `
            .pendingPage { display: grid; grid-template-rows: minmax(0, 1fr); }
            .chat_nested { display: grid; grid-template-rows: minmax(0, 1fr) 42px 0px; align-content: end; }
            #test-chat-header { grid-row: 2; }
            .content_chatFixture { grid-row: 3; display: grid; grid-template-rows: subgrid; }
            .chatContent_nested { display: grid; grid-template-rows: 0px auto; }
            #test-message-history { grid-row: 1; }
            .chatContent_nested form { grid-row: 2; }
        `;
        document.head.append(style);
        // Real message list has overflowing content; verify the history
        // retains its own scroll container rather than scrolling the shell.
        const history = document.querySelector("#test-message-history");
        for (let i = 0; i < 40; i++) {
            const message = document.createElement("div");
            message.textContent = "Message " + i;
            message.style.height = "26px";
            history.append(message);
        }
    });
    // Main chat can use a semantic list instead of messagesWrapper.
    await page.evaluate(() => {
        const old = document.querySelector("#test-chat-header");
        const head = document.createElement("section");
        head.id = old.id;
        head.setAttribute("aria-label", "Channel header");
        head.textContent = "Channel";
        old.replaceWith(head);
        const history = document.querySelector("#test-message-history");
        history.className = "scroller_fixture";
        const list = document.createElement("ol");
        list.setAttribute("data-list-id", "chat-messages");
        list.id = "chat-messages-private-test-id";
        list.textContent = "private-message-text-never-export";
        list.append(...history.childNodes);
        history.append(list);
    });
    await page.waitForSelector(".content_chatFixture[data-vc-chat-body]");
    await page.waitForSelector("#test-message-history[data-vc-chat-history]");
    await page.waitForSelector("#test-chat-header[data-vc-chat-head]");
    for (const [width, height] of [[820, 610], [420, 320], [420, 280]]) {
        await resize(width, height);
        await checkHistory();
        assert.ok(await page.evaluate(() => {
            const history = document.querySelector("#test-message-history");
            history.scrollTop = history.scrollHeight;
            return history.scrollTop > 0 && history.clientHeight > 35 &&
                getComputedStyle(history).overflowY === "auto";
        }), "Collapsed history must remain independently scrollable");
    }
    // V16: reproduce the real Honor report: five desktop grid tracks,
    // content beginning at y=402, and a fixed overlay falsely resembling a
    // header before the actual subtitleContainer. Use competing important
    // rules and an inline declaration, not just ordinary fixture styles.
    await page.evaluate(() => {
        const base = document.querySelector(".base_test");
        base.style.setProperty("display", "grid", "important");
        const style = document.createElement("style");
        style.id = "honor-device-grid-fixture";
        style.textContent = `
            html.vc-android-compact body .base_test {
                display: grid !important;
                grid-template-rows: 124px 92px 92px 92px 92px !important;
            }
            html.vc-android-compact body .base_test > .content_test {
                grid-row: 5 !important;
            }
            html.vc-android-compact body .base_test > .bar_test {
                height: 32px !important;
            }
        `;
        document.head.append(style);
        const chat = document.querySelector(".chat_nested");
        const overlay = document.createElement("div");
        overlay.id = "fixed-overlay-fixture";
        overlay.style.cssText = "position:fixed;top:0;left:0;height:170px;width:100%;pointer-events:none";
        overlay.innerHTML = '<div class="title_overlayFixture">Overlay</div>';
        chat.prepend(overlay);
        document.querySelector("#test-chat-header").className = "subtitleContainer_fixture";
    });
    await resize(617, 494);
    await page.waitForFunction(() => document.querySelector("#test-chat-header").hasAttribute("data-vc-chat-head"));
    // A late style rewrite must be repaired even without another resize,
    // keyboard event, or DOM/class change.
    await page.evaluate(() => {
        const base = document.querySelector(".base_test");
        base.style.setProperty("display", "grid", "important");
        document.querySelector(".content_test").style.setProperty("flex-grow", "0", "important");
    });
    await page.waitForFunction(() => {
        const base = document.querySelector(".base_test"), area = document.querySelector(".content_test");
        return getComputedStyle(base).display === "flex" && getComputedStyle(area).flexGrow === "1";
    }, { timeout: 3000 });
    await checkHistory();
    assert.ok(await page.evaluate(() => {
        const base = document.querySelector(".base_test"), area = document.querySelector(".content_test");
        const rect = area.getBoundingClientRect();
        const overlay = document.querySelector("#fixed-overlay-fixture");
        return getComputedStyle(base).display === "flex" && Math.abs(rect.top - 40) <= 1 &&
            rect.height >= 450 && document.querySelector("#test-message-history").clientHeight > 300 &&
            !overlay.hasAttribute("data-vc-chat-head") && getComputedStyle(overlay).position === "fixed";
    }), "Honor report: restore 454px content region and ignore fixed overlay");
    await resize(1280, 720);
    assert.equal(await page.$eval(".base_test", el => el.style.getPropertyValue("display")), "grid");
    assert.equal(await page.$eval(".base_test", el => el.style.getPropertyPriority("display")), "important");
    await page.evaluate(() => {
        document.querySelector(".base_test").style.removeProperty("display");
        document.querySelector(".content_test").style.removeProperty("flex-grow");
        document.getElementById("honor-device-grid-fixture").remove();
        document.getElementById("fixed-overlay-fixture").remove();
    });
    await resize(420, 320);
    await checkHistory();
    const report = await page.evaluate(() => Vencord.androidLayoutReport());
    assert.ok(!report.includes("private-message-text-never-export") && !report.includes("chat-messages-private-test-id"));
    assert.equal(typeof JSON.parse(report), "object");
    await page.evaluate(() => {
        const body = document.querySelector(".content_chatFixture");
        body.replaceWith(body.firstElementChild);
        document.getElementById("collapsed-chat-test-style").remove();
    });
    await page.waitForSelector(".chatContent_nested[data-vc-chat-body][data-vc-chat-column]");
    await checkHistory();
    // Also cover Discord's direct-grid shell variant, and reparenting the
    // existing sidebar without replacing it. Old area markers must be removed.
    await page.evaluate(() => {
        const base = document.querySelector(".base_test"), area = document.querySelector(".content_test");
        base.append(...area.children);
        area.remove();
        document.querySelector(".pendingPage").querySelector("[data-slate-editor]").focus();
    });
    await page.waitForFunction(() => document.querySelector(".base_test").hasAttribute("data-vc-area"));
    await checkHistory();
    // Friends has no composer and must still start just below the bounded
    // title. Check the direct notice track as well (do not hide real notices).
    await page.evaluate(() => {
        const base = document.querySelector(".base_test"), outer = document.querySelector(".pendingPage");
        const notice = document.createElement("div");
        notice.className = "notice_test";
        notice.style.height = "24px";
        notice.textContent = "Test notice";
        base.append(notice);
        const friends = document.createElement("section");
        friends.className = "page_friendsFixture";
        friends.innerHTML = '<header style="height:40px">Friends Online All Pending</header><div style="overflow:auto;flex:1">Friends list</div>';
        friends.style.cssText = "display:flex;flex-direction:column";
        outer.replaceWith(friends);
        window.testChatPage = outer;
    });
    await page.waitForSelector(".page_friendsFixture[data-vc-content]");
    for (const [width, height] of [[820, 610], [420, 320]]) {
        await resize(width, height);
        assert.ok(await page.evaluate(() => {
            const rect = sel => document.querySelector(sel).getBoundingClientRect();
            const title = rect(".bar_test"), notice = rect(".notice_test"), friends = rect(".page_friendsFixture");
            return title.top <= 1 && title.height >= 38 && title.height <= 41
                && Math.abs(notice.top - title.bottom) <= 1 && notice.height >= 23
                && Math.abs(friends.top - notice.bottom) <= 1 && friends.height >= visualViewport.height - 66
                && friends.bottom <= visualViewport.height + 1;
        }), "Friends title, notice and page must occupy the correct rows");
    }
    await page.evaluate(() => {
        document.querySelector(".page_friendsFixture").replaceWith(window.testChatPage);
        delete window.testChatPage;
        document.querySelector(".notice_test").remove();
        document.getElementById("oversized-header-test-style").remove();
    });
    await page.waitForSelector(".pendingPage[data-vc-content]");
    await page.evaluate(() => {
        const base = document.querySelector(".base_test");
        const area = document.createElement("div");
        area.className = "content_test";
        const outer = document.querySelector(".pendingPage");
        area.append(document.querySelector(".sidebar_test"), outer);
        base.append(area);
        outer.className = "page_test";
        outer.append(outer.querySelector("form"));
        outer.querySelector(".chat_nested").remove();
        document.getElementById("nested-chat-test-style").remove();
    });
    await page.waitForSelector(".content_test[data-vc-area]");
    await resize(420, 640);
    await page.evaluate(() => {
        const editor = document.querySelector("[data-slate-editor]");
        editor.textContent = "draft";
        editor.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));
    });
    await resize(860, 520);
    assert.equal(await page.$(".vc-android-nav-open"), null);
    await resize(1280, 720);
    assert.equal(await page.$(".vc-android-nav-open"), null);
    assert.equal(await page.$eval(".sidebar_test", el => getComputedStyle(el).position), "relative");
    assert.equal(await page.$eval(".sidebarList_test", el => el.getBoundingClientRect().width), 248);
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

    await page.evaluate(() => {
        document.body.insertAdjacentHTML("beforeend", '<div id="chat-messages-test"><div class="message_fixture">Hold</div></div>');
        const target = document.querySelector(".message_fixture");
        target.oncontextmenu = event => { window.testMenu = event.button; };
        target.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", isPrimary: true, bubbles: true }));
    });
    await page.waitForFunction(() => window.testMenu === 2, { timeout: 2000 });
    await press("pointercancel");

    assert.equal(await page.evaluate(() => {
        const badge = document.createElement("span");
        badge.className = "vc-test-badge";
        badge.setAttribute("aria-label", "Badge");
        document.body.append(badge);
        let visible = false;
        badge.onmouseover = () => visible = true;
        badge.onmouseout = () => visible = false;
        for (const type of ["pointerdown", "pointerup"])
            badge.dispatchEvent(new PointerEvent(type, { pointerType: "touch", isPrimary: true, bubbles: true }));
        const opened = visible;
        document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        return opened && !visible;
    }), true);

    // Passive title-only hints, nested targets and scrolling must work
    // without a physical mouse. Ordinary buttons still receive one click.
    assert.ok(await page.evaluate(() => {
        const hint = document.createElement("span");
        hint.className = "vc-title-only";
        hint.title = "Touch-only information";
        hint.innerHTML = "<i>Info</i>";
        document.body.append(hint);
        const child = hint.firstElementChild;
        const send = (node, type, x = 0, y = 0) => node.dispatchEvent(new PointerEvent(type, {
            pointerType: "touch", isPrimary: true, pointerId: 7, clientX: x, clientY: y, bubbles: true
        }));
        send(child, "pointerdown");
        send(child, "pointerup");
        const opened = document.querySelector(".vc-android-touch-tip")?.textContent === hint.title;
        document.dispatchEvent(new Event("scroll"));
        const dismissed = !document.querySelector(".vc-android-touch-tip");
        send(child, "pointerdown");
        send(child, "pointermove", 0, 40);
        send(child, "pointerup");
        const scrollSafe = !document.querySelector(".vc-android-touch-tip");
        const button = document.createElement("button");
        button.className = "vc-action-test";
        button.setAttribute("aria-label", "Action");
        let clicks = 0;
        button.onclick = () => clicks++;
        document.body.append(button);
        send(button, "pointerdown");
        send(button, "pointerup");
        button.click();
        hint.remove();
        button.remove();
        return opened && dismissed && scrollSafe && clicks === 1;
    }), "Touch hints must be readable without stealing clicks or scrolling");
    const support = await page.evaluate(() => ({
        reply: Vencord.androidPluginSupport("QuickReply"),
        image: Vencord.androidPluginSupport("ImageZoom"),
        unknown: Vencord.androidPluginSupport("FakeNitro")
    }));
    assert.ok(support.reply.touchAdapted && support.image.touchAdapted && !support.unknown.touchAdapted);
    const adapted = await page.evaluate(() => ["PlatformIndicators", "TypingIndicator", "ShowTimeoutDuration", "UserVoiceShow", "ShowConnections", "CopyFileContents"].map(name => Vencord.androidPluginSupport(name)));
    assert.ok(adapted.every(item => item.touchAdapted && item.touchHint));
    assert.match(support.reply.touchHint, /Tap/);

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

    // The plugin tag filter must work even when the legacy SearchableSelect export never loads.
    const react = await build({
        stdin: {
            contents: `
                import * as React from "react";
                import { createRoot } from "react-dom/client";
                window.testReact = React;
                window.require(3);
                const root = createRoot(document.body.appendChild(document.createElement("div")));
                window.renderSelect = multi => root.render(React.createElement(Vencord.Webpack.Common.SearchableSelect, {
                    multi, options: [{ label: "Chat", value: "Chat" }, { label: "Voice", value: "Voice" }],
                    placeholder: "Filter by Tags", value: multi ? [] : "Voice",
                    onChange: value => window.selection = value, closeOnSelect: !multi, maxVisibleItems: 5
                }));
                window.renderSelect(true);
            `, resolveDir: process.cwd()
        },
        bundle: true, write: false, format: "iife"
    });
    await page.addScriptTag({ content: react.outputFiles[0].text });
    const fallback = 'select[aria-label="Filter by Tags"]';
    await page.waitForSelector(fallback, { timeout: 3000 });
    await page.select(fallback, "0", "1");
    assert.deepEqual(await page.evaluate(() => window.selection), ["Chat", "Voice"]);
    await page.evaluate(() => {
        window.require(4);
        window.renderSelect(true);
    });
    await page.waitForFunction(() => window.combo?.selectionMode === "multiple", { timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => {
        const { options, closeOnSelect, onSelectionChange } = window.combo;
        onSelectionChange([options[0].value]);
        return [options[0].id, closeOnSelect, window.selection];
    }), ["Chat", false, ["Chat"]]);
    await page.evaluate(() => window.renderSelect(false));
    await page.waitForFunction(() => window.combo?.selectionMode === "single", { timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => {
        const { value, closeOnSelect, maxOptionsVisible, onSelectionChange } = window.combo;
        onSelectionChange("Chat");
        return [value, closeOnSelect, maxOptionsVisible, window.selection];
    }), ["Voice", true, 5, "Chat"]);

    const skipped = () => "VencordAndroid" in window && !("Vencord" in window) && !("VencordNative" in window);
    const frame = page.frames().find(f => f.url() === "https://discord.com/frame");
    assert.ok(frame);
    assert.ok(await frame.evaluate(skipped));
    await page.goto("https://example.org/app");
    assert.ok(await page.evaluate(skipped));
    assert.deepEqual(errors, []);
    const services = await build({
        entryPoints: ["android/runtime/bridge.ts"], bundle: true, format: "iife", globalName: "ServiceTest",
        define: { __vcInitialSettings: "null", __vcRendererCss: '""' }, write: false
    });
    const servicePage = await browser.newPage();
    await servicePage.evaluate(installHost, {});
    await servicePage.addScriptTag({ content: services.outputFiles[0].text });
    const calls = await servicePage.evaluate(async () => {
        await ServiceTest.copyText("hello");
        await ServiceTest.notifyPlugin("Vencord", "Test");
        await ServiceTest.exportFile(new File(["x".repeat(25000)], "test.txt"));
        if (await ServiceTest.androidControl("info") !== "1.15.23-android.test") throw Error("Missing Android version");
        for (const action of ["updates", "services", "reload"]) await ServiceTest.androidControl(action);
        return window.serviceCalls;
    });
    assert.deepEqual(calls.map(c => c.action), ["copy", "notice", "save", "control", "control", "control", "control"]);
    assert.deepEqual(calls.slice(3).map(c => c.key), ["info", "updates", "services", "reload"]);
    assert.equal(Buffer.from(calls[2].value, "base64").toString(), "x".repeat(25000));
    await assert.rejects(servicePage.evaluate(() => ServiceTest.downloadVoice("https://example.org/attachments/1")));
    await servicePage.close();
    console.log(`Android offline browser checks passed (${startup.plugins} plugins registered).`);
} finally {
    await browser.close();
}
