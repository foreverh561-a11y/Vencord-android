/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addPatch } from "@api/PluginManager";

const platform = { os: "Android", browser: "Discord Android", device: "Android" };

// Only override the Identify-specific copy. The shared browser properties drive desktop layout too.
addPatch({
    find: ".handleIdentify=",
    replacement: {
        match: /(properties:\{\.\.\.\i\.default\.getSuperProperties\(\),client_app_state:\i,is_fast_connect:!1,)/,
        replace: `$1...${JSON.stringify(platform)},`
    }
}, "AndroidGateway");

// Discord's separate fast-connect bundle can identify before Webpack starts.
// Limit the serialization change to the synchronous fast-identify handler.
const { mark } = performance;
function unhook() {
    if (performance.mark === onMark) delete (performance as Partial<Performance>).mark;
}

function onMark(this: Performance, name: string, options?: PerformanceMarkOptions) {
    const result = mark.call(this, name, options);
    if (name !== "FastConnect-identify-handler-running") return result;

    unhook();
    const { stringify } = JSON;
    function restore() {
        if (JSON.stringify === identify) JSON.stringify = stringify;
    }
    const identify: typeof JSON.stringify = function (this: JSON, value: unknown, ...args: unknown[]) {
        const frame = value as { op?: number; d?: { properties?: Record<string, unknown>; }; } | null;
        const properties = frame?.op === 2 && frame.d?.properties;
        if (!properties || properties.is_fast_connect !== true || !Object.isExtensible(properties))
            return Reflect.apply(stringify, this, [value, ...args]);

        restore();
        // Fast connect creates this plain properties object solely for serialization.
        Object.assign(properties, platform);
        return Reflect.apply(stringify, this, [value, ...args]);
    };
    JSON.stringify = identify;
    queueMicrotask(restore);
    return result;
}

performance.mark = onMark;
window.addEventListener("load", () => setTimeout(unhook, 30000), { once: true });
