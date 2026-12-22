// SPDX-License-Identifier: GPL-3.0-or-later
// Experimental companion for the Android WebView. Inject after Vencord, in the
// top-level Discord document only. No authentication or message API access.
(() => {
    "use strict";
    if (location.origin !== "https://discord.com" || window.top !== window ||
        window.__vcAndroidTouchInstalled) return;
    window.__vcAndroidTouchInstalled = true;

    const css = `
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
            display: none; position: fixed; inset-inline-start: 8px; top: 8px;
            z-index: 100; padding: 8px 12px; border: 0; border-radius: 8px;
            color: var(--text-default, white); background: var(--background-surface-high, #25252b);
            touch-action: manipulation;
        }
        @media (max-width: 760px) {
            html.vc-android-compact .vc-android-nav { display: block; }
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
    nav.textContent = "Channels";
    nav.setAttribute("aria-expanded", "false");
    function setNav(open) {
        root.classList.toggle("vc-android-nav-open", open);
        nav.setAttribute("aria-expanded", String(open));
        nav.textContent = open ? "Close channels" : "Channels";
    }
    nav.addEventListener("click", () => setNav(!root.classList.contains("vc-android-nav-open")));
    function onResize() {
        root.classList.toggle("vc-android-compact", compact.matches);
        if (!compact.matches) setNav(false);
    }
    compact.addEventListener("change", onResize);
    onResize();

    const composerSelector = 'form [contenteditable="true"][role="textbox"][data-slate-editor="true"]';
    const byPrefix = prefix => '[class^="' + prefix + '_"],[class*=" ' + prefix + '_"]';
    let scheduled = false;
    function markFirst(prefix, name) {
        const el = document.querySelector(byPrefix(prefix));
        if (el) el.classList.add(name);
    }
    function refresh() {
        scheduled = false;
        if (!document.body) return;
        if (!nav.isConnected) document.body.append(nav);
        // Do not hide the sidebar until all required layout anchors are present.
        const sidebar = document.querySelector(byPrefix("sidebar"));
        const chat = document.querySelector(byPrefix("chat"));
        const base = document.querySelector(byPrefix("base"));
        const supported = Boolean(sidebar && chat && base && sidebar !== chat);
        root.classList.toggle("vc-android-compact", compact.matches && supported);
        if (supported) {
            sidebar.classList.add("vc-android-sidebar");
            chat.classList.add("vc-android-content");
            base.classList.add("vc-android-base");
            markFirst("membersWrap", "vc-android-members");
        }
        for (const editor of document.querySelectorAll(composerSelector)) {
            const form = editor.closest("form");
            if (!form) continue;
            const row = form.querySelector(byPrefix("buttons"));
            if (!row) continue;
            let button = row.querySelector(".vc-android-send[data-vc-fallback]");
            const nativeSend = row.querySelector('button[type="submit"]:not([data-vc-fallback]),button[aria-label="Send Message"]:not([data-vc-fallback]),button[aria-label="Send message"]:not([data-vc-fallback])');
            if (nativeSend) {
                if (button) button.remove();
                nativeSend.classList.add("vc-android-send");
                continue;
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
    }
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(refresh);
    }
    document.addEventListener("input", schedule, true);
    document.addEventListener("compositionend", schedule, true);
    document.addEventListener("click", e => {
        if (compact.matches && e.target instanceof Element &&
            e.target.closest('.vc-android-sidebar a[href^="/channels/"]')) setNav(false);
    }, true);
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", schedule);
    schedule();
})();
