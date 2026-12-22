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

// Use the real plugin UI, recorder, metadata and send path. Stub only Discord services and host controls.
const host = `
export { useEffect, useRef, useState } from "react";
export * as ReactDOM from "react-dom";
export const useStateFromStores = (_, read) => read();
export const useFluxSubscription = () => {};
export const settings = {store: {echoCancellation: true, noiseSuppression: true}};
export const ChannelStore = {getChannel: () => window.channel};
export const PermissionsBits = { SEND_MESSAGES: 2048n, SEND_MESSAGES_IN_THREADS: 1n << 38n };
export const PermissionStore = {can: bit => window.bits.includes(bit)};
export const MessageActions = {}, FluxDispatcher = {}, PendingReplyStore = {getPendingReply: () => null};
export const SnowflakeUtils = {fromTimestamp: () => "123"};
export const Constants = {Endpoints: {MESSAGES: id => "/messages/" + id}};
export const RestAPI = {post: async req => window.posts.push(req)};
export const findLazy = () => class {
    constructor({file}) {
        window.upload = file;
        this.filename = file.name;
        this.uploadedFilename = "fixture.ogg";
    }
    on(key, cb) { this[key] = cb; }
    upload() { this.complete(); }
};
export const ChatBarButton = ({children, onClick}) => <button id="mic" type="button" onClick={onClick}>{children}</button>;
export const Microphone = () => <span>Mic</span>;
export const UploadIcon = () => null;
export const showToast = ({ text }) => window.notice = text;
export const chooseFile = async () => window.upload;
`;

const fixture = `
import { createRoot } from "react-dom/client";
import { AndroidVoiceButton } from "./src/plugins/voiceMessages/AndroidVoiceButton";
const root = createRoot(document.getElementById("buttons"));
window.posts = [];
const capture = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
navigator.mediaDevices.getUserMedia = async opts => window.stream = await capture(opts);
window.openChat = (type, id, denied = false, disabled = false) => {
    window.channel = { type, id, guild_id: [1,3].includes(type) ? null : "guild",
        isSystemDM: () => false, isThread: () => type === 11, isArchivedLockedThread: () => false };
    window.bits = denied ? [2048n] : [2048n, 1n << 46n, 1n << 38n];
    root.render(<AndroidVoiceButton key={id} channel={window.channel} isAnyChat={false} type={{attachments:true}} disabled={disabled}/>);
};
`;

const { outputFiles } = await build({
    stdin: { contents: fixture, loader: "jsx", resolveDir: process.cwd() },
    jsx: "automatic",
    bundle: true,
    write: false,
    define: { IS_ANDROID: "true", "process.env.NODE_ENV": '"production"' },
    plugins: [{
        name: "discord-host",
        setup(builder) {
            builder.onResolve({ filter: /^(@webpack|@api|@components|@utils|\.\/settings$)/ }, () => ({ path: "host", namespace: "mock" }));
            builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: host, loader: "jsx", resolveDir: process.cwd() }));
        }
    }]
});

const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync),
    pipe: true,
    args: ["--host-resolver-rules=MAP * ~NOTFOUND", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
});

try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.setOfflineMode(true);
    await page.setRequestInterception(true);
    page.on("request", r => r.isNavigationRequest()
        ? r.respond({ contentType: "text/html", body: '<!doctype html><form><div id="buttons"></div><span id="draft">Draft</span></form>' })
        : r.abort());
    await page.goto("https://discord.com/app");
    await page.addStyleTag({ content: await readFile("src/plugins/voiceMessages/styles.css", "utf8") });
    await page.addScriptTag({ content: outputFiles[0].text });
    page.setDefaultTimeout(7000);
    const open = async (type, name) => {
        await page.evaluate((type, name) => window.openChat(type, name), type, name);
        await page.waitForSelector("#mic");
        await page.click("#mic");
        await page.waitForSelector("form > .vc-vmsg-inline");
    };
    const click = async label => {
        await page.waitForFunction(label => Array.from(document.querySelectorAll(".vc-vmsg-inline button")).some(b => b.textContent.trim().endsWith(label)), {}, label);
        await page.evaluate(label => Array.from(document.querySelectorAll(".vc-vmsg-inline button")).find(b => b.textContent.trim().endsWith(label)).click(), label);
    };
    for (const [type, name, width] of [[1, "dm", 1050], [3, "group", 480], [0, "server", 320]]) {
        await page.setViewport({ width, height: 380 });
        await open(type, name);
        await click("Record");
        await page.waitForSelector("canvas");
        await page.waitForFunction(() => document.querySelector("time")?.textContent === "0:01");
        await click("Pause");
        await click("Resume");
        assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
        await click("Preview");
        await page.waitForSelector("audio");
        assert.equal(await page.evaluate(() => window.stream.active), false);
        await click("Send");
        await page.waitForSelector(".vc-vmsg-inline", { hidden: true });
        const { url, body } = await page.evaluate(() => window.posts.at(-1));
        assert.equal(url, "/messages/" + name);
        assert.equal(body.flags, 8192);
        assert.equal(body.channel_id, name);
        const attachment = body.attachments[0];
        assert.equal(attachment.filename, "voice-message.ogg");
        assert.ok(attachment.duration_secs > 0);
        assert.ok(Buffer.from(attachment.waveform, "base64").some(value => value > 0));
    }
    await open(0, "audio-upload");
    await click("Upload audio");
    await page.waitForSelector("audio");
    await click("Cancel");
    await open(1, "cancel");
    await click("Record");
    await page.waitForSelector("canvas");
    await click("Cancel");
    await page.waitForFunction(() => !window.stream.active);
    await open(3, "channel-switch");
    await click("Record");
    await page.waitForSelector("canvas");
    await page.evaluate(() => window.openChat(0, "denied", true));
    await page.waitForSelector("#mic", { hidden: true });
    await page.waitForFunction(() => !window.stream.active);
    assert.equal(await page.evaluate(() => window.posts.length), 3);
    assert.equal(await page.$eval("#draft", el => el.textContent), "Draft");
    assert.deepEqual(errors, []);
    console.log("Inline VoiceMessages passed DM, group DM and guild text checks, upload, cancellation, permission denial and channel-switch cleanup.");
} finally {
    await browser.close();
}
