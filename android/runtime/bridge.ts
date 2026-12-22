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

function request(action: "read" | "write" | "open", key: string, value?: string) {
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
