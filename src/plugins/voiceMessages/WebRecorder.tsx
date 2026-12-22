/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2023 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { Button } from "@components/Button";
import { useFluxSubscription } from "@utils/react";
import { MediaEngineStore, showToast, useEffect, useRef, useState } from "@webpack/common";

import type { VoiceRecorder } from ".";
import { settings } from "./settings";
import { finishWebRecording, startWebRecording } from "./startWebRecording";

export const VoiceRecorderWeb: VoiceRecorder = ({ setAudioBlob, onRecordingChange }) => {
    const [phase, setPhase] = useState<"idle" | "requesting" | "recording" | "paused" | "finishing">("idle");
    const active = useRef<MediaRecorder | null>(null);
    const closed = useRef(false);

    function cancel() {
        closed.current = true;
        const recorder = active.current;
        active.current = null;
        if (recorder && recorder.state !== "inactive") recorder.stop();
        recorder?.stream.getTracks().forEach(track => track.stop());
    }

    useFluxSubscription("VENCORD_STOP_RECORDING", cancel);
    useEffect(() => {
        closed.current = false;
        return cancel;
    }, []);

    function reset() {
        active.current = null;
        setPhase("idle");
        onRecordingChange(false);
    }

    async function toggleRecording() {
        if (active.current) {
            if (active.current.state === "inactive") return;
            setPhase("finishing");
            active.current.stop();
            return;
        }
        if (phase !== "idle") return;

        setPhase("requesting");
        onRecordingChange(true);
        const result = await startWebRecording({
            echoCancellation: settings.store.echoCancellation,
            noiseSuppression: settings.store.noiseSuppression,
            deviceId: IS_ANDROID ? undefined : MediaEngineStore.getInputDeviceId()
        }, closed);
        if (!result || closed.current) return;
        if (!result.recorder) {
            reset();
            showToast({ text: result.error, variant: "critical" });
            return;
        }

        const { recorder, chunks } = result;
        active.current = recorder;
        setPhase("recording");
        let failed = false;
        recorder.onerror = () => failed = true;
        recorder.onstop = async () => {
            recorder.stream.getTracks().forEach(track => track.stop());
            if (closed.current) return;
            try {
                if (failed) throw new Error("Recording interrupted");
                const blob = await finishWebRecording(chunks, recorder.mimeType);
                if (!closed.current) setAudioBlob(blob);
            } catch {
                if (!closed.current) showToast({ text: "Could not prepare the recording. Try recording again.", variant: "critical" });
            } finally {
                if (!closed.current) reset();
            }
        };
    }

    const waiting = phase === "requesting" || phase === "finishing";
    return (
        <>
            <Button disabled={waiting} onClick={toggleRecording}>
                {phase === "requesting" ? "Waiting for mic…" : phase === "finishing" ? "Preparing…" : phase === "idle" ? "Start recording" : "Stop recording"}
            </Button>
            <Button
                disabled={waiting || phase === "idle"}
                onClick={() => {
                    const recorder = active.current;
                    if (!recorder || recorder.state === "inactive") return;
                    if (recorder.state === "paused") {
                        recorder.resume();
                        setPhase("recording");
                    } else {
                        recorder.pause();
                        setPhase("paused");
                    }
                }}
            >
                {phase === "paused" ? "Resume" : "Pause"} recording
            </Button>
        </>
    );
};
