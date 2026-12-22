/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChatBarButton, ChatBarButtonFactory } from "@api/ChatButtons";
import { Microphone, UploadIcon } from "@components/Icons";
import { useFluxSubscription } from "@utils/react";
import { chooseFile } from "@utils/web";
import { Channel } from "@vencord/discord-types";
import { ChannelStore, PermissionStore, ReactDOM, showToast, useEffect, useRef, useState, useStateFromStores } from "@webpack/common";

import { AudioMetadata, canRecord, getAudioMetadata, sendAudio } from "./audio";
import { settings } from "./settings";
import { finishWebRecording, startWebRecording } from "./startWebRecording";

type Phase = "idle" | "requesting" | "recording" | "paused" | "processing" | "preview" | "sending";
type Clip = { blob: Blob; meta: AudioMetadata; url: string; };

const maxSeconds = 20 * 60;

export const AndroidVoiceButton: ChatBarButtonFactory = ({ channel, disabled, isAnyChat, type }) => {
    const allowed = useStateFromStores([PermissionStore], () => canRecord(channel), [channel]);
    if (disabled || !allowed || (!isAnyChat && !type.attachments)) return null;
    return <VoiceButton key={channel.id} channel={channel} />;
};

function VoiceButton({ channel }: { channel: Channel; }) {
    const anchor = useRef<HTMLSpanElement>(null);
    const [form, setForm] = useState<HTMLElement | null>(null);

    function open() {
        const target = anchor.current?.closest<HTMLElement>('form, [class^="form_"], [class*=" form_"]');
        if (target) setForm(target);
        else showToast({ text: "Open a chat to record a voice message.", variant: "critical" });
    }

    useFluxSubscription("VENCORD_OPEN_VOICE", event => {
        if (event.channelId === channel.id) open();
    });

    return (
        <>
            <ChatBarButton tooltip="Record voice message" onClick={open}>
                <span className="vc-vmsg-anchor" ref={anchor}><Microphone width={24} height={24} /></span>
            </ChatBarButton>
            {form && ReactDOM.createPortal(<InlineRecorder channelId={channel.id} close={() => setForm(null)} />, form)}
        </>
    );
}

function RecordingMeter({ recorder, stop }: { recorder: MediaRecorder; stop(): void; }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        const context = new AudioContext();
        if (context.state === "suspended") context.resume().catch(() => {});
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        const source = context.createMediaStreamSource(recorder.stream);
        source.connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        const levels = new Float32Array(56);
        const brush = canvas.current!.getContext("2d")!;
        let last = performance.now();
        let duration = 0;
        const updateClock = () => {
            const now = performance.now();
            if (recorder.state === "recording") duration += now - last;
            last = now;
        };
        const resetClock = () => last = performance.now();
        recorder.addEventListener("resume", resetClock);
        const interval = setInterval(() => {
            updateClock();
            if (recorder.state !== "recording") return;
            if (duration >= maxSeconds * 1000) return stop();
            setElapsed(Math.floor(duration / 1000));

            analyser.getFloatTimeDomainData(samples);
            let energy = 0;
            for (const sample of samples) energy += sample * sample;
            levels.copyWithin(0, 1);
            levels[levels.length - 1] = Math.min(1, Math.sqrt(energy / samples.length) * 5);
            brush.clearRect(0, 0, 280, 40);
            brush.fillStyle = "#abb5ff";
            levels.forEach((level, i) => {
                const h = 3 + 36 * level;
                brush.fillRect(i * 5, 20 - h / 2, 3, h);
            });
        }, 75);
        return () => {
            clearInterval(interval);
            recorder.removeEventListener("resume", resetClock);
            source.disconnect();
            context.close();
        };
    }, [recorder]);

    return (
        <>
            <time>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</time>
            <canvas ref={canvas} width={280} height={40} aria-label="Microphone level" />
        </>
    );
}

function InlineRecorder({ channelId, close }: { channelId: string; close(): void; }) {
    const [phase, setPhase] = useState<Phase>("idle");
    const [clip, setClip] = useState<Clip>();
    const closed = useRef(false);
    const active = useRef<MediaRecorder | null>(null);
    const uploading = useRef(false);

    function cancel() {
        closed.current = true;
        const recorder = active.current;
        active.current = null;
        if (recorder && recorder.state !== "inactive") recorder.stop();
        recorder?.stream.getTracks().forEach(track => track.stop());
    }

    useEffect(() => {
        closed.current = false;
        const background = () => {
            if (document.hidden) stop();
        };
        document.addEventListener("visibilitychange", background);
        return () => {
            document.removeEventListener("visibilitychange", background);
            cancel();
        };
    }, []);

    useEffect(() => () => {
        if (clip) URL.revokeObjectURL(clip.url);
    }, [clip]);

    function permitted() {
        const channel = ChannelStore.getChannel(channelId);
        return !closed.current && !!channel && canRecord(channel);
    }

    function fail(text: string) {
        if (closed.current) return;
        setPhase("idle");
        showToast({ text, variant: "critical" });
    }

    async function prepare(chunks: Blob[], type: string) {
        if (closed.current) return;
        setPhase("processing");
        try {
            const blob = await finishWebRecording(chunks, type.startsWith("audio/webm") ? type : "audio/ogg; codecs=opus");
            const header = new TextDecoder().decode(await blob.slice(0, 64).arrayBuffer());
            if (!header.startsWith("OggS") || !header.includes("OpusHead")) throw new Error("Invalid voice clip");
            const meta = await getAudioMetadata(blob);
            if (closed.current) return;
            if (!meta.duration || meta.duration > maxSeconds + 1) return fail("Choose a voice clip up to 20 minutes long.");
            setClip({ blob, meta, url: URL.createObjectURL(blob) });
            setPhase("preview");
        } catch {
            fail("Could not prepare this recording. Use an Ogg or WebM Opus clip.");
        }
    }

    async function record() {
        if (phase !== "idle" || !permitted()) return;
        setPhase("requesting");
        const result = await startWebRecording({
            echoCancellation: settings.store.echoCancellation,
            noiseSuppression: settings.store.noiseSuppression
        }, closed);
        if (!result) return;
        if (!result.recorder) return fail(result.error);
        const { recorder, chunks } = result;
        if (closed.current || document.hidden || !permitted()) {
            recorder.stop();
            recorder.stream.getTracks().forEach(track => track.stop());
            return fail("Return to the chat before recording.");
        }
        active.current = recorder;
        setPhase("recording");
        let interrupted = false;
        recorder.onerror = () => {
            interrupted = true;
            stop();
        };
        recorder.onstop = () => {
            active.current = null;
            recorder.stream.getTracks().forEach(track => track.stop());
            if (interrupted) fail("Recording interrupted. Try recording again.");
            else prepare(chunks, recorder.mimeType);
        };
        for (const track of recorder.stream.getTracks()) {
            track.onended = () => {
                if (closed.current) return;
                showToast({ text: "Microphone disconnected. Check the clip before sending.", variant: "critical" });
                stop();
            };
        }
    }

    function stop() {
        const recorder = active.current;
        if (!recorder || recorder.state === "inactive") return;
        setPhase("processing");
        recorder.stop();
    }

    function pause() {
        const recorder = active.current;
        if (!recorder || recorder.state === "inactive") return;
        if (recorder.state === "paused") {
            recorder.resume();
            setPhase("recording");
        } else {
            recorder.pause();
            setPhase("paused");
        }
    }

    async function upload() {
        setPhase("processing");
        const file = await chooseFile("audio/*").catch(() => null);
        if (closed.current) return;
        if (!file) return setPhase("idle");
        if (file.size > 25 * 1024 * 1024) return fail("Choose a voice clip smaller than 25 MB.");
        const type = file.type === "video/webm" || file.name.toLowerCase().endsWith(".webm") ? "audio/webm" : file.type;
        await prepare([file], type);
    }

    async function send() {
        if (!clip || uploading.current) return;
        uploading.current = true;
        setPhase("sending");
        try {
            await sendAudio(channelId, clip.blob, clip.meta, permitted);
            if (!closed.current) close();
        } catch {
            uploading.current = false;
            if (closed.current) return;
            setPhase("preview");
            showToast({ text: "Could not send voice message. Check the channel and permissions before retrying.", variant: "critical" });
        }
    }

    const live = phase === "paused" || phase === "recording";
    return (
        <div role="group" aria-label="Voice message" className="vc-vmsg-inline">
            <button type="button" disabled={phase === "sending"} onClick={() => { cancel(); close(); }}>Cancel</button>
            {phase === "idle" && <>
                <button type="button" onClick={upload}><UploadIcon width={18} height={18} /> Upload audio</button>
                <button type="button" className="vc-vmsg-primary" onClick={record}><Microphone width={18} height={18} /> Record</button>
            </>}
            {phase === "requesting" && <span role="status">Waiting for microphone…</span>}
            {phase === "processing" && <span role="status">Preparing audio…</span>}
            {live && active.current && <>
                <RecordingMeter recorder={active.current} stop={stop} />
                <button type="button" onClick={pause}>{phase === "paused" ? "Resume" : "Pause"}</button>
                <button type="button" className="vc-vmsg-primary" onClick={stop}>Preview</button>
            </>}
            {clip && <>
                <audio controls src={clip.url} aria-label="Voice preview" />
                <button type="button" className="vc-vmsg-primary" disabled={phase === "sending"} onClick={send}>
                    {phase === "sending" ? "Sending…" : "Send"}
                </button>
            </>}
        </div>
    );
}
