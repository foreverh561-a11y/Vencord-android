/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

let compactWindow = false;
let scheduleLayout;
let nav;

// Keep the desktop layout while giving Discord a usable minimum canvas in a floating window.
export function resizeDesktop(width) {
    if (!document.head || !Number.isFinite(width) || width < 1) return;
    let viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) {
        viewport = document.createElement("meta");
        viewport.name = "viewport";
        document.head.append(viewport);
    }
    // Use the actual window in CSS pixels. Do not shrink a forced desktop canvas.
    // Keyboard height changes must not change the layout mode or the page scale.
    compactWindow = width < 1000;
    if (!compactWindow) {
        closeNavigation();
        document.documentElement.classList.remove("vc-android-compact");
    }
    const content = "width=device-width, initial-scale=1, interactive-widget=resizes-content";
    if (viewport.content !== content) viewport.content = content;
    document.documentElement.style.setProperty("--vc-android-zoom", "1");
    document.documentElement.classList.toggle("vc-android-narrow", compactWindow);
    scheduleLayout?.();
}

function setNav(open) {
    document.documentElement.classList.toggle("vc-android-nav-open", open);
    if (!nav) return;
    const expanded = String(open);
    const label = open ? "Close navigation" : "Servers, channels and direct messages";
    const glyph = open ? "×" : "☰";
    if (nav.getAttribute("aria-expanded") !== expanded) nav.setAttribute("aria-expanded", expanded);
    if (nav.getAttribute("aria-label") !== label) nav.setAttribute("aria-label", label);
    if (nav.textContent !== glyph) nav.textContent = glyph;
}

export function closeNavigation() {
    if (!document.documentElement.classList.contains("vc-android-nav-open")) return false;
    setNav(false);
    return true;
}

document.addEventListener("DOMContentLoaded", () => {
    const css = `
        /* Keep the ordinary Discord/theme font for ordinary characters. DisplayMath
           contains only the bundled mathematical alphabet/symbol subset. Autocomplete
           and typing rows use their own text classes rather than username classes. */
        html {
            --vc-android-text-font: DisplayMath, var(--font-primary, sans-serif),
                "Noto Sans Math", "Noto Sans Symbols 2", "Noto Sans Symbols", "Noto Sans", sans-serif;
        }
        :is([class*="username_"], [class*="displayName_"], [class*="name_"], [class*="channelName_"],
            [class*="userTag_"], [class*="title_"], [data-slate-editor], [class*="typing_"],
            [class*="typingIndicator_"], [class*="typingText_"], [class*="typingUsers_"],
            [class*="placeholder_"], [class*="mention_"], .mention, [class*="markup_"],
            [class*="messageContent_"], [class*="mentionWrapper_"], [class*="textArea_"],
            [class*="slateTextArea_"], [class*="textAreaSlate_"], [class*="autocomplete_"],
            [class*="autocompleteRow_"], [class*="autocompleteRowContent_"], [class*="autocompleteInner_"],
            [class*="autocompleteOption_"], [role="listbox"], [role="option"], [role="status"],
            [aria-live="polite"], [class*="tooltip_"], [role="tooltip"], .vc-typing-indicator, [class*="vc-typing-"]):not(:is(code, pre, kbd, samp, svg, math, [class*="codeBlock_"], [class*="icon_"], [class*="emoji_"]), :is(code, pre, kbd, samp, svg, math, [class*="codeBlock_"], [class*="icon_"], [class*="emoji_"]) *),
        :is([class*="username_"], [class*="displayName_"], [class*="name_"], [class*="channelName_"],
            [class*="userTag_"], [class*="title_"], [data-slate-editor], [class*="typing_"],
            [class*="typingIndicator_"], [class*="typingText_"], [class*="typingUsers_"],
            [class*="placeholder_"], [class*="mention_"], .mention, [class*="markup_"],
            [class*="messageContent_"], [class*="mentionWrapper_"], [class*="textArea_"],
            [class*="slateTextArea_"], [class*="textAreaSlate_"], [class*="autocomplete_"],
            [class*="autocompleteRow_"], [class*="autocompleteRowContent_"], [class*="autocompleteInner_"],
            [class*="autocompleteOption_"], [role="listbox"], [role="option"], [role="status"],
            [aria-live="polite"], [class*="tooltip_"], [role="tooltip"], .vc-typing-indicator, [class*="vc-typing-"])
            :where(div, span, strong, b, em, a, small, p, label, button, li):not(:is(code, pre, kbd, samp, svg, math, [class*="codeBlock_"], [class*="icon_"], [class*="emoji_"]), :is(code, pre, kbd, samp, svg, math, [class*="codeBlock_"], [class*="icon_"], [class*="emoji_"]) *) {
            font-family: var(--vc-android-text-font) !important;
        }
        :is([class*="markup_"], [class*="messageContent_"], [data-slate-editor]) :is(code, pre, kbd, samp) {
            font-family: var(--font-code, monospace);
        }
        html.vc-android-compact :is([role="menu"], [role="dialog"]) {
            max-width: calc(100dvw - 12px);
            max-height: calc(100dvh - 12px);
            overflow: auto;
            overscroll-behavior: contain;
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
            display: none; position: absolute; inset-inline-start: 0; top: 0; z-index: 100;
            width: 40px; height: 40px; padding: 0; border: 0; border-radius: 8px;
            font-size: 22px; color: var(--text-default, white); background: var(--background-surface-high, #25252b);
            touch-action: manipulation; cursor: pointer;
        }
        .vc-android-backdrop { display: none; }
        /* Use the native width decision rather than a second viewport media query.
           IME focus, zoom and transient layout measurements must not expose the desktop sidebar. */
        html.vc-android-narrow {
            overflow-x: clip !important;
        }
        html.vc-android-narrow :is(body, #app-mount, [data-vc-base], [data-vc-area]) {
            overflow-x: clip !important;
            max-width: 100% !important;
        }
        html.vc-android-narrow:not(.vc-android-nav-open) :is(
            [data-vc-sidebar], [data-vc-detached-rail],
            [data-vc-base] > :is([class^="sidebar_"], [class*=" sidebar_"], [class^="guilds_"], [class*=" guilds_"]),
            [data-vc-area] > :is([class^="sidebar_"], [class*=" sidebar_"], [class^="guilds_"], [class*=" guilds_"]),
            :is([class^="base_"], [class*=" base_"]) > :is([class^="sidebar_"], [class*=" sidebar_"], [class^="guilds_"], [class*=" guilds_"]),
            :is([class^="base_"], [class*=" base_"]) > :is([class^="content_"], [class*=" content_"]) > :is([class^="sidebar_"], [class*=" sidebar_"], [class^="guilds_"], [class*=" guilds_"])
        ) {
            display: none !important;
        }
            html.vc-android-narrow.vc-android-compact {
                --vc-android-header: calc(40px * var(--vc-android-zoom, 1));
                --vc-android-rail: var(--custom-guild-list-width, 72px);
            }
            .vc-android-compact #app-mount, .vc-android-compact [data-vc-base], .vc-android-compact [data-vc-area] {
                min-width: 0 !important; min-height: 0 !important;
            }
            .vc-android-compact [data-vc-base] {
                --custom-app-top-bar-height: var(--vc-android-header) !important;
                position: relative; width: 100% !important; max-width: 100% !important; max-height: 100dvh;
            }
            .vc-android-compact [data-vc-area]:not([data-vc-base]) {
                display: flex !important; flex-direction: column;
                grid-column: 1 / -1 !important;
                width: 100% !important; max-width: 100% !important;
            }
            .vc-android-compact [data-vc-base][data-vc-area] {
                grid-template-columns: [start] 0px [guildsEnd] 0px [channelsEnd] minmax(0, 1fr) [end] !important;
            }
            .vc-android-compact [data-vc-content] {
                grid-column: 1 / -1 !important; width: 100% !important; max-width: 100% !important;
            }
            .vc-android-compact [data-vc-base] > :is([class^="bar_"], [class*=" bar_"]) {
                margin-inline-start: var(--vc-android-header);
            }
            .vc-android-compact .vc-android-nav {
                display: block; zoom: var(--vc-android-zoom, 1);
            }
            .vc-android-compact [data-vc-area] {
                position: relative !important; isolation: isolate;
            }
            .vc-android-compact.vc-android-nav-open .vc-android-backdrop {
                display: block; position: absolute; inset: 0; z-index: 90;
                background: rgb(0 0 0 / 48%); touch-action: none;
            }
            /* A positioned sidebar loses Discord's subgrid. Give both virtualized lists
               bounded, independent tracks and reserve the actual height of the account panel. */
            html.vc-android-compact [data-vc-sidebar], html.vc-android-compact [data-vc-detached-rail] {
                position: absolute !important; inset: 0 auto 0 0 !important; grid-area: auto !important;
                z-index: 91 !important; box-sizing: border-box; overflow: hidden !important;
                height: auto !important; min-height: 0 !important; min-width: 0 !important;
                width: min(420px, 100%) !important; max-width: none !important;
                zoom: var(--vc-android-zoom, 1);
                background: var(--background-base-lowest, #202125) !important;
            }
            html.vc-android-compact [data-vc-sidebar] {
                display: grid !important;
                grid-template-columns: var(--vc-android-rail) max-content minmax(0, 1fr) !important;
                grid-template-rows: minmax(0, 1fr) auto !important;
                grid-template-areas: "guildsList betterFoldersSidebar channelsList" "account account account" !important;
            }
            .vc-android-compact [data-vc-sidebar] > :is([class^="guilds_"], [class*=" guilds_"]) {
                grid-area: guildsList; min-height: 0; margin-bottom: 0 !important;
            }
            .vc-android-compact [data-vc-sidebar] > :is([class^="sidebarList_"], [class*=" sidebarList_"]) {
                grid-area: channelsList; min-height: 0; min-width: 0; width: auto !important;
            }
            .vc-android-compact [data-vc-sidebar] > :is([class^="panels_"], [class*=" panels_"]) {
                grid-area: account; position: relative !important; inset: auto !important;
                width: auto !important; margin: 4px;
            }
            .vc-android-compact [data-vc-sidebar] > [class*="sidebarResizeHandle_"],
            .vc-android-compact [data-vc-sidebar]::after { display: none !important; }
            .vc-android-compact :is([data-vc-sidebar], [data-vc-detached-rail]) :is([class^="scrollerBase_"], [class*=" scrollerBase_"]) {
                min-height: 0 !important; overscroll-behavior-y: contain;
            }
            html.vc-android-compact [data-vc-detached-rail] {
                width: var(--vc-android-rail) !important; margin: 0 !important;
            }
            html.vc-android-compact [data-vc-sidebar="split"] {
                grid-template-columns: minmax(0, 1fr) !important;
                grid-template-areas: "channelsList" "account" !important;
                left: var(--vc-android-rail) !important;
                width: min(348px, calc(100% - var(--vc-android-rail))) !important;
            }
            html.vc-android-compact [data-vc-base][data-vc-area] > :is([data-vc-sidebar], [data-vc-detached-rail], .vc-android-backdrop) {
                top: 40px !important;
            }
            html.vc-android-compact:not(.vc-android-nav-open) :is([data-vc-sidebar], [data-vc-detached-rail]),
            .vc-android-compact [data-vc-members] { display: none !important; }
            .vc-android-compact [data-vc-content] { min-width: 0 !important; min-height: 0 !important; flex: 1 1 0 !important; }
            .vc-android-compact [data-vc-content] [class*="chatContent_"] { min-width: 0; }
            /* Use a full-width editor and a separate scrollable actions row.
               Keep every original Discord/plugin action rather than hiding it. */
            .vc-android-narrow form[data-vc-compose] { min-width: 0 !important; margin-inline: 0 !important; }
            .vc-android-narrow [data-vc-compose-row] {
                display: flex !important; flex-wrap: wrap !important;
                align-items: center; min-width: 0 !important; max-width: 100% !important;
            }
            .vc-android-narrow [data-vc-compose-input] {
                flex: 1 1 65% !important; min-width: 0 !important; max-width: 100% !important;
            }
            .vc-android-narrow [data-vc-compose-actions] {
                display: flex !important; flex: 1 0 100% !important; width: 100% !important;
                min-width: 0 !important; max-width: 100% !important;
                overflow-x: auto !important; overflow-y: hidden; scrollbar-width: none;
                justify-content: flex-start !important; touch-action: pan-x;
            }
            .vc-android-narrow [data-vc-compose-actions] > * { flex-shrink: 0 !important; }
            .vc-android-narrow [data-vc-compose-actions] :is(button[type="submit"], .vc-android-send) {
                position: sticky; right: 0; z-index: 2;
                margin-inline-start: auto; background-color: var(--background-surface-high, #25252b);
            }
            .vc-android-narrow [data-slate-editor] { min-width: 0 !important; font-size: max(16px, 1em); overflow-wrap: anywhere; }
            .vc-android-narrow [class*="chatContent_"] { width: 100% !important; max-width: 100% !important; }
            .vc-android-narrow [data-vc-content] [class*="membersWrap_"] { display: none !important; }
    `;
    const style = document.createElement("style");
    style.textContent = css;
    const root = document.documentElement;
    root.append(style);
    const backdrop = document.createElement("div");
    backdrop.className = "vc-android-backdrop";
    nav = document.createElement("button");
    nav.type = "button";
    nav.className = "vc-android-nav";
    nav.addEventListener("click", () => setNav(!root.classList.contains("vc-android-nav-open")));
    backdrop.addEventListener("click", closeNavigation);

    setNav(false);

    const composerSelector = 'form [contenteditable="true"][role="textbox"][data-slate-editor="true"]';
    const byPrefix = prefix => '[class^="' + prefix + '_"],[class*=" ' + prefix + '_"]';
    const relevant = ["form", ...["sidebar", "guilds", "sidebarList", "page", "chat", "membersWrap"].map(byPrefix)].join(",");
    let scheduled = false;
    let activeSidebar;
    let activePage;
    let currentRoute = location.pathname;

    function refreshNavigation() {
        // The Friends and server home pages have no chat component. Use Discord's
        // persistent page container so switching servers doesn't remove the menu.
        for (const sidebar of document.querySelectorAll(byPrefix("sidebar"))) {
            const base = sidebar.closest(byPrefix("base"));
            if (!base) continue;
            const area = sidebar.parentElement;
            // During Slate edits Discord can replace or temporarily rename its page
            // wrapper. Prefer the currently focused chat over a generic first match.
            const focused = document.activeElement?.closest?.(composerSelector);
            let page = focused?.closest(byPrefix("page")) ?? focused?.closest(byPrefix("chat"));
            if (!page || !base.contains(page) || sidebar.contains(page))
                page = base.querySelector(byPrefix("page")) ?? base.querySelector(byPrefix("chat"));
            if (!page && activePage?.isConnected && base.contains(activePage))
                page = activePage;
            if (!page || sidebar.contains(page) || page.contains(sidebar)) continue;
            const rail = sidebar.querySelector(byPrefix("guilds")) ?? area.querySelector(byPrefix("guilds"));
            if (!rail && !sidebar.querySelector(byPrefix("sidebarList"))) continue;

            if (activeSidebar && activeSidebar !== sidebar) {
                for (const node of document.querySelectorAll("[data-vc-base], [data-vc-area], [data-vc-content], [data-vc-sidebar], [data-vc-detached-rail], [data-vc-members]"))
                    for (const name of ["data-vc-base", "data-vc-area", "data-vc-content", "data-vc-sidebar", "data-vc-detached-rail", "data-vc-members"]) node.removeAttribute(name);
                closeNavigation();
            }
            if (activePage && activePage !== page) activePage.removeAttribute("data-vc-content");
            activeSidebar = sidebar;
            activePage = page;
            base.dataset.vcBase = "";
            area.dataset.vcArea = "";
            page.dataset.vcContent = "";
            const members = page.querySelector(byPrefix("membersWrap"));
            if (members) members.dataset.vcMembers = "";
            sidebar.dataset.vcSidebar = rail && !sidebar.contains(rail) ? "split" : "grid";
            rail?.toggleAttribute("data-vc-detached-rail", sidebar.dataset.vcSidebar === "split");
            if (nav.parentElement !== base) base.append(nav);
            if (backdrop.parentElement !== area) area.append(backdrop);
            return true;
        }
        return false;
    }

    function refresh() {
        scheduled = false;
        if (currentRoute !== location.pathname) {
            currentRoute = location.pathname;
            closeNavigation();
        }
        if (compactWindow) {
            // A transient DOM gap is not a request to switch back to desktop mode.
            // Keep the narrow layout and its explicit navigation state until a
            // valid replacement tree is found or native reports a wide window.
            if (refreshNavigation()) root.classList.add("vc-android-compact");
        } else {
            root.classList.remove("vc-android-compact");
            closeNavigation();
            nav.remove();
            backdrop.remove();
        }
        for (const editor of document.querySelectorAll(composerSelector)) updateComposer(editor);
    }

    function updateComposer(editor) {
        const form = editor.closest("form");
        if (!form) return;
        const row = form.querySelector(byPrefix("buttons"));
        if (!row) return;
        // Mark only the shared composer container and its direct editor branch.
        // Discord retains its original Slate editor, event handlers and draft.
        let shared = row.parentElement;
        while (shared && shared !== form && !shared.contains(editor)) shared = shared.parentElement;
        if (shared?.contains(editor) && shared.contains(row)) {
            let input = editor;
            while (input.parentElement && input.parentElement !== shared) input = input.parentElement;
            let actions = row;
            while (actions.parentElement && actions.parentElement !== shared) actions = actions.parentElement;
            if (input !== actions) {
                form.dataset.vcCompose = "";
                shared.dataset.vcComposeRow = "";
                input.dataset.vcComposeInput = "";
                actions.dataset.vcComposeActions = "";
            }
        }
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
                closeNavigation();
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
        if (!editor) return;
        // IME input is not navigation. Repair a replaced layout on the same frame,
        // without changing the caret, draft, selection or Discord's own handlers.
        closeNavigation();
        if (compactWindow) {
            if (refreshNavigation()) root.classList.add("vc-android-compact");
            schedule();
        }
        updateComposer(editor);
    }
    document.addEventListener("focusin", onInput, true);
    document.addEventListener("beforeinput", onInput, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("compositionstart", onInput, true);
    document.addEventListener("compositionend", onInput, true);
    scheduleLayout = schedule;
    window.addEventListener("resize", schedule, { passive: true });
    window.visualViewport?.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("popstate", schedule);
    // Only a deliberate user tap starts an inline Discord video. Preserve normal
    // player handlers and never force autoplay or bypass WebView media policy.
    document.addEventListener("click", e => {
        if (!e.isTrusted || !(e.target instanceof HTMLVideoElement)) return;
        const video = e.target;
        if (video.controls || !video.paused || video.ended) return;
        video.playsInline = true;
        video.controls = true;
        video.play().catch(() => { /* native controls remain available for retry */ });
    });
    document.addEventListener("click", e => {
        if (!root.classList.contains("vc-android-nav-open") || !(e.target instanceof Element)) return;
        if (e.target.closest(composerSelector) || e.target.closest("form [data-vc-compose-actions]")) {
            closeNavigation();
            return;
        }
        if (e.target.closest('[data-vc-sidebar] a[href^="/channels/"]') &&
            !e.target.closest(byPrefix("guilds"))) setNav(false);
    }, true);
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !e.defaultPrevented && closeNavigation()) e.preventDefault();
    });
    // Ignore chat traffic, presence updates and animated text outside the composer.
    new MutationObserver(records => {
        for (const record of records) {
            const form = record.target.closest?.("form");
            if (form) {
                const editor = form.querySelector(composerSelector);
                if (editor) {
                    if (editor.contains(document.activeElement)) closeNavigation();
                    updateComposer(editor);
                }
                if (currentRoute !== location.pathname) return schedule();
                continue;
            }
            if (root.classList.contains("vc-android-compact") &&
                (!nav.isConnected || !backdrop.isConnected || record.target.hasAttribute?.("data-vc-area"))) return schedule();
            for (const node of [...record.addedNodes, ...record.removedNodes]) {
                if (node instanceof Element && (node.matches(relevant) || node.querySelector(relevant))) return schedule();
            }
        }
    }).observe(root, { childList: true, subtree: true });
    // Native also supplies the exact WebView width after navigation. This
    // initial value avoids a shrunken desktop viewport during startup.
    resizeDesktop(window.innerWidth);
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
    const target = e.target.closest('[data-vc-sidebar] [role="treeitem"], [data-vc-sidebar] a[href^="/channels/"], .vc-chatbar-button [role="button"], [class*="vc-"][aria-label], body [class*="vc-"] [aria-label], [id^="chat-messages-"] [class*="message_"]');
    if (!target || e.target.closest('input, textarea, [contenteditable="true"]') || (e.target.closest("a") && !target.closest("[data-vc-sidebar]"))) return;
    origin = e;
    timer = setTimeout(() => {
        held = target;
        target.classList.add("vc-android-held");
        target.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
        if (target.closest('[data-vc-sidebar], [id^="chat-messages-"]')) {
            target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: e.clientX, clientY: e.clientY }));
        }
        timer = setTimeout(clearHold, 3000);
    }, 450);
}, true);
document.addEventListener("contextmenu", e => {
    if (!e.isTrusted || !origin || !held?.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
}, true);
document.addEventListener("pointermove", e => {
    if (origin && e.pointerId === origin.pointerId && Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 10) clearHold();
}, { capture: true, passive: true });
// A short tap on a passive plugin badge reveals its existing hover tooltip.
// Leave buttons, links and keyboard activation to their original handlers.
document.addEventListener("pointerup", e => {
    const badge = origin?.target.closest('[class*="vc-"][aria-label], body [class*="vc-"] [aria-label]');
    if (!held && badge && e.pointerId === origin.pointerId &&
        !badge.closest('button, a, [role="button"], [role="menuitem"], [tabindex]')) {
        clearTimeout(timer);
        held = badge;
        badge.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
        timer = setTimeout(clearHold, 3000);
    }
    origin = null;
    if (!held) clearTimeout(timer);
}, true);
document.addEventListener("pointercancel", clearHold, true);
document.addEventListener("click", e => {
    if (held?.classList.contains("vc-android-held") && e.detail && held.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
    }
}, true);
window.addEventListener("blur", clearHold);
