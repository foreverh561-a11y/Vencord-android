/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { webmToOgg } from "./webmToOgg";

const opusTypes = ["audio/ogg; codecs=opus", "audio/webm; codecs=opus"];

export async function startWebRecording(audio: MediaTrackConstraints, closed: { current: boolean; }) {
    const mimeType = typeof MediaRecorder !== "undefined" && opusTypes.find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType || !navigator.mediaDevices?.getUserMedia)
        return { error: "This browser does not support Opus recording." };

    let stream: MediaStream | undefined;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ audio });
        // Android can return a microphone grant after the modal closes.
        if (closed.current) {
            stream.getTracks().forEach(track => track.stop());
            return;
        }

        const chunks: Blob[] = [];
        const recorder = new MediaRecorder(stream, { mimeType });
        recorder.addEventListener("dataavailable", e => chunks.push(e.data));
        recorder.start();
        return { recorder, chunks };
    } catch {
        stream?.getTracks().forEach(track => track.stop());
        return { error: "Could not start recording. Check microphone permissions." };
    }
}

export async function finishWebRecording(chunks: Blob[], mimeType: string) {
    const blob = new Blob(chunks, { type: mimeType });
    if (!blob.size) throw new Error("Empty recording");
    return mimeType.startsWith("audio/webm") ? webmToOgg(await blob.arrayBuffer()) : blob;
}
