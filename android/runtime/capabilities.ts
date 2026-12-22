/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export interface AndroidHost {
    readPreference(key: string): Promise<string | null>;
    writePreference(key: string, value: string): Promise<void>;
    openHttpsUrl(url: string): Promise<void>;
}

export interface AndroidCapabilities {
    readonly platform: "android";
    readonly supportsWindowsMaterial: false;
    readSettings<T>(fallback: T, validate: (value: unknown) => value is T): Promise<T>;
    writeSettings<T>(value: T): Promise<void>;
    readQuickCss(): Promise<string>;
    writeQuickCss(css: string): Promise<void>;
    openExternal(url: string): Promise<void>;
}

export function parseSettings<T>(raw: string | null, fallback: T, validate: (value: unknown) => value is T) {
    if (raw === null) return fallback;
    try {
        const parsed: unknown = JSON.parse(raw);
        return validate(parsed) ? parsed : fallback;
    } catch {
        return fallback;
    }
}

export function createAndroidCapabilities(host: AndroidHost): AndroidCapabilities {
    return {
        platform: "android",
        supportsWindowsMaterial: false,
        async readSettings<T>(fallback: T, validate: (value: unknown) => value is T) {
            const raw = await host.readPreference("vencord.settings");
            return parseSettings(raw, fallback, validate);
        },
        async writeSettings<T>(value: T) {
            const serialized = JSON.stringify(value);
            if (serialized === undefined) throw new TypeError("Settings must be JSON serializable");
            await host.writePreference("vencord.settings", serialized);
        },
        async readQuickCss() {
            return (await host.readPreference("vencord.quickCss")) ?? "";
        },
        async writeQuickCss(css: string) {
            await host.writePreference("vencord.quickCss", css);
        },
        async openExternal(value: string) {
            const url = new URL(value);
            if (url.protocol !== "https:" || url.username || url.password)
                throw new Error("Only HTTPS links without embedded credentials are supported");
            await host.openHttpsUrl(url.href);
        }
    };
}
