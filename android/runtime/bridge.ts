/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { AndroidHost } from "./capabilities";

// Lexical bindings supplied by the document-start bundle, never interpolated as executable JS.
declare const __vcInitialSettings: string | null;
declare const __vcRendererCss: string;
export const initialSettings = __vcInitialSettings;
export const rendererCss = __vcRendererCss;

const port: Pick<MessagePort, "postMessage" | "onmessage"> = window.VencordAndroid;
const pending = new Map<number, (ok: boolean, value: string | null) => void>();
let sequence = 0;

port.onmessage = ({ data }) => {
    const { id, ok, value } = JSON.parse(data);
    pending.get(id)?.(ok === true, value ?? null);
};

function request(action: "read" | "write" | "open" | "save" | "notice" | "copy" | "control", key: string, value?: string) {
    return new Promise<string | null>((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
            pending.delete(id);
            reject(new Error("Android bridge timed out"));
        }, 60_000);
        pending.set(id, (ok, result) => {
            clearTimeout(timer);
            pending.delete(id);
            if (ok) resolve(result);
            else reject(new Error("Android rejected the request"));
        });
        try {
            port.postMessage(JSON.stringify({ id, action, key, value }));
        } catch (err) {
            clearTimeout(timer);
            pending.delete(id);
            reject(err);
        }
    });
}

export const host: AndroidHost = {
    readPreference: key => request("read", key),
    async writePreference(key, value) {
        await request("write", key, value);
    },
    async openHttpsUrl(url) {
        await request("open", "", url);
    }
};

export function copyText(text: string) {
    return request("copy", "", text).then(() => {});
}

export function notifyPlugin(title: string, body: string) {
    return request("notice", title, body).then(() => true, () => false);
}

export async function exportFile(file: File) {
    if (file.size > 4194304) throw new Error("Android plugin exports are limited to 4 MiB");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parts: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += 24576)
        parts.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24576))));
    await request("save", file.name, parts.join(""));
}

export async function downloadVoice(src: string) {
    const url = new URL(src);
    if (url.protocol !== "https:" || !["cdn.discordapp.com", "media.discordapp.net"].includes(url.host)
        || !url.pathname.startsWith("/attachments/")) throw new Error("Unexpected attachment URL");
    const response = await fetch(url, { credentials: "omit", redirect: "error" });
    if (!response.ok || Number(response.headers.get("Content-Length")) > 4194304) throw new Error("Download failed");
    await exportFile(new File([await response.blob()], "voice-message.ogg"));
}

/** Native actions are allowlisted by the foreground Activity. */
export function androidControl(action: "info" | "updates" | "services" | "reload") {
    return request("control", action);
}
