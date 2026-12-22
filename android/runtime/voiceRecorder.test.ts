/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import assert from "node:assert/strict";
import { test, TestContext } from "node:test";

import { startWebRecording } from "@plugins/voiceMessages/startWebRecording";

function microphone(t: TestContext) {
    const stop = t.mock.fn();
    const getUserMedia = t.mock.fn(async () => ({ getTracks: () => [{ stop }] }));
    const start = t.mock.fn();
    const isTypeSupported = t.mock.fn((type: string) => type.startsWith("audio/webm"));
    class Recorder extends EventTarget {
        static isTypeSupported = isTypeSupported;
        start = start;
        mimeType: string;
        constructor(_stream, { mimeType }) {
            super();
            this.mimeType = mimeType;
        }
    }

    Object.assign(navigator, { mediaDevices: { getUserMedia } });
    Object.assign(globalThis, { MediaRecorder: Recorder });
    t.after(() => {
        Reflect.deleteProperty(navigator, "mediaDevices");
        Reflect.deleteProperty(globalThis, "MediaRecorder");
    });
    return { start, stop, getUserMedia, isTypeSupported };
}

test("VoiceMessages checks for supported Opus codecs before asking for microphone access", async t => {
    const { isTypeSupported, getUserMedia } = microphone(t);
    isTypeSupported.mock.mockImplementation(() => false);
    const result = await startWebRecording({}, { current: false });
    assert.match(result?.error ?? "", /Opus/);
    assert.equal(getUserMedia.mock.callCount(), 0);
});

test("VoiceMessages reports denied permission and releases the microphone on recording failure", async t => {
    const { start, stop, getUserMedia } = microphone(t);
    getUserMedia.mock.mockImplementationOnce(async () => { throw new Error("Denied"); });
    const denied = await startWebRecording({}, { current: false });
    assert.match(denied?.error ?? "", /permissions/);
    assert.equal(start.mock.callCount(), 0);
    start.mock.mockImplementationOnce(() => { throw new Error("Recording failed"); });
    const failed = await startWebRecording({}, { current: false });
    assert.ok(failed?.error);
    assert.equal(stop.mock.callCount(), 1);
});

test("VoiceMessages releases a permission grant that arrives after closing the modal", async t => {
    const { start, stop } = microphone(t);
    const closed = { current: false };
    const result = startWebRecording({}, closed);
    closed.current = true;
    assert.equal(await result, undefined);
    assert.equal(start.mock.callCount(), 0);
    assert.equal(stop.mock.callCount(), 1);
});

test("VoiceMessages uses WebM when the WebView cannot directly record Ogg", async t => {
    const { start, stop } = microphone(t);
    const result = await startWebRecording({}, { current: false });
    assert.equal(result?.recorder?.mimeType, "audio/webm; codecs=opus");
    assert.equal(start.mock.callCount(), 1);
    assert.equal(stop.mock.callCount(), 0);
    const data = new Blob(["recorded"]);
    result.recorder.dispatchEvent(Object.assign(new Event("dataavailable"), { data }));
    assert.deepEqual(result.chunks, [data]);
});
