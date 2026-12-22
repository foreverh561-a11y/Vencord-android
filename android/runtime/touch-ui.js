/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Keep the desktop layout while giving Discord a usable minimum canvas in a floating window.
export function resizeDesktop(width) {
    if (!document.head || !Number.isFinite(width) || width < 1) return;
    let viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) {
        viewport = document.createElement("meta");
        viewport.name = "viewport";
        document.head.append(viewport);
    }
    const canvas = width < 760 ? 700 : 960;
    const content = width < canvas
        ? `width=${canvas}, initial-scale=${width / canvas}, interactive-widget=resizes-content`
        : "width=device-width, initial-scale=1, interactive-widget=resizes-content";
    if (viewport.content !== content) viewport.content = content;
}

document.addEventListener("DOMContentLoaded", () => {
    const css = `
        :is([class*="username_"], [class*="displayName_"], [class*="name_"], [class*="channelName_"], [class*="userTag_"], [class*="title_"], [data-slate-editor]) {
            font-family: DisplayMath, var(--font-primary, sans-serif);
        }
        .vc-chatbar-button [role="button"] { touch-action: manipulation; }
        .vc-android-held [class*="buttons_"] { opacity: 1; visibility: visible; }
        .vc-android-send {
            display: inline-flex; align-items: center; justify-content: center;
            flex: 0 0 40px; width: 40px; height: 40px;
            border: 0; border-radius: 50%; color: white; background: #5865f2;
            margin-inline: 4px; align-self: center; cursor: pointer; touch-action: manipulation;
        }
        .vc-android-send[hidden] { display: none !important; }
        .vc-android-send:focus-visible, .vc-android-nav:focus-visible {
            outline: 2px solid white; outline-offset: 2px;
        }
        .vc-android-nav {
            display: none; position: fixed; inset-inline-start: 4px; top: 0;
            z-index: 100; padding: 8px; border: 0; border-radius: 8px;
            color: var(--text-default, white); background: var(--background-surface-high, #25252b);
            touch-action: manipulation;
        }
        @media (max-width: 760px) {
            html.vc-android-compact #app-mount, html.vc-android-compact .vc-android-content { min-height: 0 !important; }
            html.vc-android-compact .vc-android-nav { display: block; }
            html.vc-android-compact .vc-android-sidebar {
                position: fixed !important; inset: 38px auto 0 0 !important; z-index: 90;
                max-width: 90vw; background: var(--background-base-lowest, #202125);
            }
            html.vc-android-compact .vc-android-content [class*="chatContent_"] { min-width: 0; }
            html.vc-android-compact .vc-android-content form [class*="buttons_"] {
                max-width: 48vw; overflow-x: auto; scrollbar-width: none;
            }
            html.vc-android-compact .vc-android-content form [class*="buttons_"] > * { flex-shrink: 0; }
            html.vc-android-compact:not(.vc-android-nav-open) .vc-android-sidebar { display: none !important; }
            html.vc-android-compact .vc-android-members { display: none !important; }
            html.vc-android-compact .vc-android-content { min-width: 0 !important; flex: 1 1 0 !important; }
            html.vc-android-compact .vc-android-base { min-width: 0 !important; }
        }
    `;
    const style = document.createElement("style");
    style.textContent = css;
    const root = document.documentElement;
    root.append(style);
    const compact = matchMedia("(max-width: 760px)");
    const nav = document.createElement("button");
    nav.type = "button";
    nav.className = "vc-android-nav";
    nav.setAttribute("aria-label", "Channels");
    nav.textContent = "☰";
    nav.setAttribute("aria-expanded", "false");
    function setNav(open) {
        root.classList.toggle("vc-android-nav-open", open);
        nav.setAttribute("aria-expanded", String(open));
        nav.textContent = open ? "×" : "☰";
    }
    nav.addEventListener("click", () => setNav(!root.classList.contains("vc-android-nav-open")));
    const composerSelector = 'form [contenteditable="true"][role="textbox"][data-slate-editor="true"]';
    const byPrefix = prefix => '[class^="' + prefix + '_"],[class*=" ' + prefix + '_"]';
    const relevant = ["form", byPrefix("sidebar"), byPrefix("chat"), byPrefix("membersWrap")].join(",");
    let scheduled = false;

    function refresh() {
        scheduled = false;
        if (!nav.isConnected) document.body.append(nav);
        let sidebar, chat, base;
        if (!compact.matches) setNav(false);
        if (compact.matches) {
            sidebar = document.querySelector(byPrefix("sidebar"));
            chat = document.querySelector(byPrefix("chat"));
            base = document.querySelector(byPrefix("base"));
            sidebar?.classList.add("vc-android-sidebar");
            chat?.classList.add("vc-android-content");
            base?.classList.add("vc-android-base");
            document.querySelector(byPrefix("membersWrap"))?.classList.add("vc-android-members");
        }
        root.classList.toggle("vc-android-compact", Boolean(compact.matches && sidebar && chat && base && !sidebar.contains(chat)));
        for (const editor of document.querySelectorAll(composerSelector)) updateComposer(editor);
    }

    function updateComposer(editor) {
        const form = editor.closest("form");
        if (!form) return;
        const row = form.querySelector(byPrefix("buttons"));
        if (!row) return;
        let button = row.querySelector(".vc-android-send[data-vc-fallback]");
        const nativeSend = form.querySelector('button[type="submit"]:not([data-vc-fallback]),[role="button"][aria-label="Send Message"]:not([data-vc-fallback]),button[aria-label="Send Message"]:not([data-vc-fallback]),button[aria-label="Send message"]:not([data-vc-fallback])');
        if (nativeSend) {
            if (button) button.remove();
            // Discord owns the layout and click handler of its native button.
            return;
        }
        // Preserve Discord's Slate composer and existing Enter submission path.
        // If a future Discord version rejects synthetic keyboard events this
        // fallback must be replaced with the native submit control.
        if (!button) {
            button = document.createElement("button");
            button.type = "button";
            button.className = "vc-android-send";
            button.dataset.vcFallback = "true";
            button.setAttribute("aria-label", "Send message");
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("viewBox", "0 0 24 24");
            svg.setAttribute("width", "24");
            svg.setAttribute("height", "24");
            svg.setAttribute("aria-hidden", "true");
            const path = document.createElementNS(svg.namespaceURI, "path");
            path.setAttribute("fill", "currentColor");
            path.setAttribute("d", "M3 3l19 9-19 9 3-8 9-1-9-1z");
            svg.append(path);
            button.append(svg);
            button.addEventListener("pointerdown", e => e.preventDefault());
            button.addEventListener("click", () => {
                const current = form.querySelector('[contenteditable="true"][role="textbox"][data-slate-editor="true"]');
                if (!current || !current.textContent?.trim() || current.getAttribute("aria-disabled") === "true") return;
                current.focus({ preventScroll: true });
                current.dispatchEvent(new KeyboardEvent("keydown", {
                    key: "Enter", code: "Enter", keyCode: 13, which: 13,
                    bubbles: true, cancelable: true, composed: true
                }));
            });
            row.append(button);
        }
        if (button.type === "button") {
            const hasText = Boolean(editor.textContent?.trim());
            if (button.hidden === hasText) button.hidden = !hasText;
        }
    }
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(refresh);
    }
    function onInput(e) {
        const editor = e.target.closest?.(composerSelector);
        if (editor) updateComposer(editor);
    }
    document.addEventListener("input", onInput, true);
    document.addEventListener("compositionend", onInput, true);
    compact.addEventListener("change", schedule);
    document.addEventListener("click", e => {
        if (compact.matches && e.target instanceof Element &&
            e.target.closest('.vc-android-sidebar a[href^="/channels/"]')) setNav(false);
    }, true);
    // Ignore chat traffic, presence updates and animated text outside the composer.
    new MutationObserver(records => {
        if (scheduled) return;
        for (const record of records) {
            const form = record.target.closest?.("form");
            if (form) {
                const editor = form.querySelector(composerSelector);
                if (editor) updateComposer(editor);
                continue;
            }
            for (const node of record.addedNodes) {
                if (node instanceof Element && (node.matches(relevant) || node.querySelector(relevant))) return schedule();
            }
        }
    }).observe(root, { childList: true, subtree: true });
    schedule();
}, { once: true });

// A stationary touch reveals hover UI. Leave normal clicks, scrolling and hardware pointers alone.
let timer;
let held;
let origin;
function clearHold() {
    clearTimeout(timer);
    origin = null;
    if (held) {
        held.classList.remove("vc-android-held");
        held.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
        held = null;
    }
}

document.addEventListener("pointerdown", e => {
    clearHold();
    if (e.pointerType !== "touch" || !e.isPrimary || !(e.target instanceof Element)) return;
    const target = e.target.closest('.vc-chatbar-button [role="button"], [class*="vc-"][aria-label], [class*="vc-"] [aria-label], [id^="chat-messages-"] [class*="message_"]');
    if (!target || e.target.closest('a, input, textarea, [contenteditable="true"]')) return;
    origin = e;
    timer = setTimeout(() => {
        held = target;
        target.classList.add("vc-android-held");
        target.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
        timer = setTimeout(clearHold, 3000);
    }, 450);
}, true);
document.addEventListener("pointermove", e => {
    if (origin && e.pointerId === origin.pointerId && Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 10) clearHold();
}, { capture: true, passive: true });
document.addEventListener("pointerup", () => {
    origin = null;
    if (!held) clearTimeout(timer);
}, true);
document.addEventListener("pointercancel", clearHold, true);
document.addEventListener("click", e => {
    if (held && e.detail && held.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
    }
}, true);
window.addEventListener("blur", clearHold);
