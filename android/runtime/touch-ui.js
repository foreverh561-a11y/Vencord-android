/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

let compactWindow = false;
let scheduleLayout;
let nav;
let lastLayoutReport;
let lastProblemReport;

// On-device geometry only. Never collect text, IDs, URLs or credentials.
export function androidLayoutReport() {
    return JSON.stringify(lastProblemReport ?? lastLayoutReport ?? { status: "No compact chat captured yet" }, null, 2);
}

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
            font-family: DisplayMath, var(--font-primary, sans-serif),
                "Noto Sans Math", "Noto Sans Symbols 2", "Noto Sans Symbols", "Noto Sans", sans-serif !important;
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
        [data-vc-image-zoom] { touch-action: none; }
        @media (hover: none) and (pointer: coarse) {
            .vc-addon-title-container { height: auto; min-height: 1.25em; }
            .vc-addon-title { position: static; overflow-wrap: anywhere; white-space: normal; }
            .vc-addon-title:hover { animation: none; }
            .vc-addon-note { height: auto; -webkit-line-clamp: unset; line-clamp: unset; }
        }
        .vc-android-held [class*="buttons_"] { opacity: 1; visibility: visible; }
        .vc-android-nav:focus-visible {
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
                position: relative; box-sizing: border-box;
                width: 100% !important; max-width: 100% !important;
                height: 100dvh !important; max-height: 100dvh !important;
                /* A compact shell is a vertical stack, not a desktop grid.
                   No named or implicit grid rows may consume its height. */
                display: flex !important; flex-direction: column !important;
                align-items: stretch !important; justify-content: flex-start !important;
                row-gap: 0 !important;
            }
            .vc-android-compact [data-vc-area]:not([data-vc-base]) {
                display: flex !important; flex-direction: column;
                grid-column: 1 / -1 !important;
                width: 100% !important; max-width: 100% !important;
            }
            /* Only the outer page participates in the shell stack. */
            .vc-android-compact [data-vc-base] > [data-vc-area],
            .vc-android-compact [data-vc-base][data-vc-area] > [data-vc-content] {
                flex: 1 1 0 !important; order: 0 !important;
                align-self: stretch !important; min-height: 0 !important;
            }
            .vc-android-compact [data-vc-base] > :is([class^="notice_"], [class*=" notice_"], [class^="notices_"], [class*=" notices_"], [class^="noticeContainer_"], [class*=" noticeContainer_"]) {
                flex: 0 0 auto !important; order: -1 !important;
                min-width: 0 !important;
            }
            .vc-android-compact [data-vc-area] > [data-vc-content] {
                width: 100% !important; max-width: 100% !important;
                min-height: 0 !important; min-width: 0 !important;
            }
            .vc-android-compact [data-vc-base] > :is([class^="bar_"], [class*=" bar_"]) {
                flex: 0 0 var(--vc-android-header) !important; order: -2 !important;
                box-sizing: border-box;
                height: var(--vc-android-header) !important;
                min-height: 0 !important; max-height: var(--vc-android-header) !important;
                align-self: stretch !important;
                margin-block: 0 !important;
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
            .vc-android-compact [data-vc-area] > [data-vc-content] { flex: 1 1 0 !important; }
            .vc-android-compact [data-vc-content] :is([class^="chat_"], [class*=" chat_"], [class^="chatContent_"], [class*=" chatContent_"]) {
                min-height: 0 !important; min-width: 0 !important;
            }
            .vc-android-compact [data-vc-content] [class*="chatContent_"] { min-width: 0; }
            /* Desktop chat uses grid/subgrid tracks which are no longer valid
               after the compact shell removes the sidebar. Rebuild only the
               identified main chat layout, leaving the virtualized scroller,
               messages and editor owned by Discord. */
            .vc-android-compact :is([data-vc-chat-path], [data-vc-chat-root], [data-vc-chat-column]) {
                display: flex !important; flex-direction: column !important;
                flex: 1 1 0 !important; align-items: stretch !important;
                justify-content: flex-start !important; align-content: stretch !important;
                min-height: 0 !important; min-width: 0 !important;
                height: auto !important; max-height: 100% !important;
                box-sizing: border-box;
            }
            .vc-android-compact [data-vc-area] > [data-vc-content][data-vc-chat-path],
            .vc-android-compact [data-vc-area] > [data-vc-content][data-vc-chat-root] {
                align-self: stretch !important;
            }
            .vc-android-compact [data-vc-chat-body] {
                display: flex !important; flex-direction: row !important;
                flex: 1 1 0 !important; align-items: stretch !important;
                min-height: 0 !important; min-width: 0 !important;
                height: auto !important; max-height: 100% !important;
            }
            .vc-android-compact [data-vc-chat-body][data-vc-chat-column] {
                flex-direction: column !important;
            }
            .vc-android-compact [data-vc-chat-head] {
                flex: 0 0 auto !important; order: -1 !important;
                align-self: stretch !important; min-height: 0 !important;
                height: auto !important; max-height: none !important;
                margin-block-start: 0 !important;
            }
            .vc-android-compact [data-vc-chat-history] {
                flex: 1 1 0 !important; align-self: stretch !important;
                min-height: 0 !important; min-width: 0 !important;
                height: auto !important; max-height: 100% !important;
            }
            .vc-android-compact [data-vc-chat-compose] {
                flex: 0 0 auto !important; align-self: stretch !important;
                order: 1 !important; min-width: 0 !important;
            }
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
    const relevant = ["form", ...["sidebar", "guilds", "sidebarList", "page", "chat", "chatContent", "messagesWrapper", "membersWrap"].map(byPrefix)].join(",");
    let scheduled = false;
    let activeSidebar;
    let activePage;
    let activeArea;
    let activeBase;
    let activeRail;
    let activeMembers;
    let currentRoute = location.pathname;

    // The content marker belongs on the direct child of the sidebar's layout
    // area. A nested page/chat can share a Discord class prefix, particularly
    // during a React render or a composer remount.
    function directBranch(area, node) {
        if (!node || node === area || !area.contains(node)) return null;
        while (node.parentElement !== area) node = node.parentElement;
        return node;
    }

    // Critical shell declarations must win even against late-loaded theme
    // and Discord rules. The device report showed five implicit grid tracks
    // despite the stylesheet override. Own only shell geometry, remember
    // original inline values and restore them on fullscreen or remount.
    const shellStyles = new Map();
    let observedShell = new Set();
    // React and theme code can rewrite inline geometry without resizing or
    // replacing a node. Observe only the handful of shell nodes, not every
    // animated message. Ignore our own writes by comparing the applied values.
    const shellObserver = new MutationObserver(records => {
        if (!compactWindow) return;
        for (const { target } of records) {
            const saved = shellStyles.get(target);
            if (saved && [...saved].some(([name, original]) =>
                target.style.getPropertyValue(name) !== original.applied ||
                target.style.getPropertyPriority(name) !== "important")) {
                schedule();
                return;
            }
        }
    });
    function observeShell() {
        const nodes = new Set(shellStyles.keys());
        if (nodes.size === observedShell.size && [...nodes].every(node => observedShell.has(node))) return;
        shellObserver.disconnect();
        for (const node of nodes) shellObserver.observe(node, { attributes: true, attributeFilter: ["style"] });
        observedShell = nodes;
    }
    function applyShell(base, area, page) {
        const next = new Map();
        const add = (node, values) => {
            if (node) next.set(node, { ...next.get(node), ...values });
        };
        const stack = {
            display: "flex", "flex-direction": "column", "align-items": "stretch",
            "justify-content": "flex-start", "row-gap": "0px", "min-height": "0px",
            "min-width": "0px"
        };
        const fill = {
            "flex-grow": "1", "flex-shrink": "1", "flex-basis": "0px",
            "min-height": "0px", "min-width": "0px", height: "0px",
            "align-self": "stretch", order: "0", "max-width": "100%",
            "margin-top": "0px", "margin-bottom": "0px"
        };
        add(base, {
            ...stack, position: "relative", "box-sizing": "border-box",
            height: "100dvh", "max-height": "100dvh", width: "100%", "max-width": "100%",
            "--custom-app-top-bar-height": "40px"
        });
        if (area !== base) add(area, { ...stack, ...fill, position: "relative" });
        add(page, fill);
        const title = [...base.children].find(node => node.matches(byPrefix("bar")));
        add(title, {
            "flex-grow": "0", "flex-shrink": "0", "flex-basis": "40px",
            height: "40px", "min-height": "40px", "max-height": "40px",
            "box-sizing": "border-box", "align-self": "stretch", order: "-2",
            "margin-top": "0px", "margin-bottom": "0px", "margin-inline-start": "40px"
        });
        for (const node of base.children) {
            if (node.matches(byPrefix("notice") + "," + byPrefix("notices") + "," + byPrefix("noticeContainer")))
                add(node, { "flex-grow": "0", "flex-shrink": "0", "flex-basis": "auto", order: "-1" });
        }
        reconcileShell(next);
    }
    function reconcileShell(next = new Map()) {
        for (const [node, saved] of shellStyles) {
            for (const [name, original] of saved) {
                if (next.get(node)?.[name] != null) continue;
                // Do not overwrite a newer value from Discord or a plugin.
                if (node.style.getPropertyValue(name) === original.applied && node.style.getPropertyPriority(name) === "important") {
                    if (original.value) node.style.setProperty(name, original.value, original.priority);
                    else node.style.removeProperty(name);
                }
                saved.delete(name);
            }
            if (!saved.size) shellStyles.delete(node);
        }
        for (const [node, values] of next) {
            let saved = shellStyles.get(node);
            if (!saved) shellStyles.set(node, saved = new Map());
            for (const [name, value] of Object.entries(values)) {
                const current = node.style.getPropertyValue(name), priority = node.style.getPropertyPriority(name);
                let original = saved.get(name);
                if (!original || current !== original.applied || priority !== "important") {
                    original = { value: current, priority, applied: "" };
                    saved.set(name, original);
                }
                if (current !== value || priority !== "important") node.style.setProperty(name, value, "important");
                original.applied = node.style.getPropertyValue(name);
            }
        }
        observeShell();
    }

    const chatMarkers = new Map();
    const historySelector = '[data-list-id="chat-messages"],[id^="chat-messages-"],[role="log"]';
    function findHistory(column) {
        return column.querySelector(byPrefix("messagesWrapper")) ?? column.querySelector(historySelector);
    }

    let reportTime = -Infinity;
    let reportQueued = false;
    function captureLayout(page) {
        if (reportQueued || performance.now() - reportTime < 400) return;
        reportQueued = true;
        requestAnimationFrame(() => {
            reportQueued = false;
            if (!compactWindow || !page.isConnected || !page.matches("[data-vc-content]")) return;
            const column = page.matches(byPrefix("chatContent")) ? page : page.querySelector(byPrefix("chatContent"));
            if (!column) return;
            reportTime = performance.now();
            const history = findHistory(column);
            const round = n => Math.round(n);
            const allowed = ["base", "bar", "content", "page", "chat", "chatContent", "messagesWrapper", "scroller", "scrollerBase", "scrollerInner", "title", "subtitleContainer", "container", "form", "sidebar", "channelBottomBarArea"];
            const describe = node => {
                if (!node) return null;
                const rect = node.getBoundingClientRect(), css = getComputedStyle(node);
                return {
                    tag: node.tagName,
                    kinds: allowed.filter(name => node.matches(byPrefix(name))),
                    markers: ["base", "area", "content", "sidebar", "chat-path", "chat-root", "chat-head", "chat-body", "chat-column", "chat-history", "chat-compose"].filter(name => node.hasAttribute("data-vc-" + name)),
                    box: [rect.x, rect.y, rect.width, rect.height].map(round),
                    client: [node.clientWidth, node.clientHeight],
                    display: css.display,
                    position: css.position,
                    flexDirection: css.flexDirection,
                    overflowY: css.overflowY,
                    rows: [...css.gridTemplateRows.matchAll(/-?\d+(?:\.\d+)?px/g)].map(match => round(parseFloat(match[0]))),
                    align: css.alignItems,
                    justify: css.justifyContent
                };
            };
            const chain = node => {
                const result = [];
                while (node && result.length < 15) {
                    result.push(describe(node));
                    if (node === activeBase) break;
                    node = node.parentElement;
                }
                return result;
            };
            const editor = column.querySelector(composerSelector);
            const chat = column.closest(byPrefix("chat"));
            const markedHead = page.querySelector("[data-vc-chat-head]");
            const markedHistory = page.querySelector("[data-vc-chat-history]");
            const report = {
                schema: 2,
                viewport: [window.innerWidth, window.innerHeight, visualViewport?.width ?? 0, visualViewport?.height ?? 0].map(round),
                compact: root.classList.contains("vc-android-compact"),
                drawerOpen: root.classList.contains("vc-android-nav-open"),
                historyDetected: !!history,
                page: describe(page),
                sidebar: describe(activeSidebar),
                chat: describe(chat),
                header: describe(markedHead),
                history: describe(markedHistory),
                columnChain: chain(column),
                historyChain: chain(history),
                editorChain: chain(editor),
                chatChildren: chat ? [...chat.children].slice(0, 12).map(describe) : [],
                baseChildren: activeBase ? [...activeBase.children].slice(0, 12).map(describe) : []
            };
            lastLayoutReport = report;
            if (!markedHead || !markedHistory || page.getBoundingClientRect().top > 120 ||
                markedHead.getBoundingClientRect().top - page.getBoundingClientRect().top > 120 ||
                markedHistory.getBoundingClientRect().height < 35)
                lastProblemReport = report;
        });
    }
    function refreshChat(page) {
        const next = new Map();
        const mark = (node, name) => {
            if (!node) return;
            if (!next.has(node)) next.set(node, new Set());
            next.get(node).add("data-vc-chat-" + name);
        };
        // Match the main chat using the message wrapper and chatContent
        // together, not a generic title or nested thread's composer.
        const columns = [...(page.matches(byPrefix("chatContent")) ? [page] : []),
            ...page.querySelectorAll(byPrefix("chatContent"))];
        for (const column of columns) {
            const history = findHistory(column);
            if (!history) continue;
            const chat = column.closest(byPrefix("chat"));
            if (!chat || !page.contains(chat) || chat === column) continue;
            const body = directBranch(chat, column);
            if (!body) continue;
            // Only a header sibling of the chat body is eligible. Do not
            // reorder arbitrary message headings, call controls or tooltips.
            const inFlow = [...chat.children].filter(node => node !== body &&
                !["fixed", "absolute"].includes(getComputedStyle(node).position));
            // Honor report: an unrelated fixed overlay precedes the real
            // subtitleContainer. Prefer that direct, in-flow channel header.
            const head = inFlow.find(node => node.matches(byPrefix("subtitleContainer"))) ??
                inFlow.find(node => node.matches(byPrefix("title") + ",header,[role=banner],[role=toolbar],section[aria-label]")) ??
                inFlow.find(node => node.querySelector(byPrefix("title") + "," + byPrefix("subtitleContainer") + ",[role=toolbar]"));
            if (!head) continue;
            for (let node = chat.parentElement; node && page.contains(node); node = node.parentElement)
                mark(node, "path");
            mark(chat, "root");
            mark(head, "head");
            mark(body, "body");
            // Intermediate wrappers can retain their desktop subgrid too.
            // Keep the body row horizontal for real profile/member panels;
            // its main column and intermediate wrappers grow to fill it.
            for (let node = column; node && node !== body; node = node.parentElement)
                mark(node, "column");
            if (body === column) mark(column, "column");
            const editor = column.querySelector(composerSelector);
            // Locate the split even when accessibility wrappers contain both.
            let split = column;
            while (editor && split !== history) {
                const historyBranch = directBranch(split, history);
                const composer = directBranch(split, editor);
                if (!historyBranch || !composer || historyBranch !== composer) break;
                mark(historyBranch, "column");
                split = historyBranch;
            }
            const historyBranch = directBranch(split, history);
            const composer = editor && directBranch(split, editor);
            if (historyBranch && historyBranch !== composer) {
                mark(historyBranch, "history");
                mark(composer, "compose");
            }
            break;
        }
        for (const [node, names] of chatMarkers)
            for (const name of names)
                if (!next.get(node)?.has(name)) node.removeAttribute(name);
        chatMarkers.clear();
        for (const [node, names] of next) {
            for (const name of names) if (!node.hasAttribute(name)) node.setAttribute(name, "");
            chatMarkers.set(node, names);
        }
    }

    function refreshNavigation() {
        // The Friends and server home pages have no chat component. Use Discord's
        // persistent page container so switching servers doesn't remove the menu.
        for (const sidebar of document.querySelectorAll(byPrefix("sidebar"))) {
            const base = sidebar.closest(byPrefix("base"));
            if (!base) continue;
            const area = sidebar.parentElement;
            const rail = sidebar.querySelector(byPrefix("guilds")) ?? area.querySelector(byPrefix("guilds"));
            if (!rail && !sidebar.querySelector(byPrefix("sidebarList"))) continue;
            const valid = node => node?.parentElement === area && node !== sidebar
                && !node.contains(sidebar) && !(rail && node.contains(rail))
                && node !== backdrop && node !== nav;
            const focused = document.activeElement?.closest?.(composerSelector);
            // Focus identifies the chat, but its outer sibling determines placement.
            // Ignore focus inside menus and preserve the stable outer page through
            // temporary class changes or loss of focus during IME composition.
            let page = directBranch(area, focused);
            if (!valid(page)) {
                const candidates = [...area.querySelectorAll(byPrefix("page") + "," + byPrefix("chat"))]
                    .map(node => directBranch(area, node)).filter(valid);
                page = valid(activePage) && (candidates.includes(activePage) || !candidates.length)
                    ? activePage : candidates[0];
            }
            if (!valid(page)) continue;

            if (activeSidebar !== sidebar || activeArea !== area || activeBase !== base || activePage !== page) {
                // Remove stale markers even if only the area or page changed.
                // A cloned subtree can copy data attributes from its old shell.
                for (const [selector, keep] of [
                    ["data-vc-base", base], ["data-vc-area", area], ["data-vc-content", page],
                    ["data-vc-sidebar", sidebar], ["data-vc-detached-rail", rail]
                ]) {
                    for (const node of document.querySelectorAll("[" + selector + "]"))
                        if (node !== keep) node.removeAttribute(selector);
                }
                if (activeSidebar && (activeSidebar !== sidebar || activeArea !== area || activeBase !== base || activePage !== page)) closeNavigation();
            }
            activeSidebar = sidebar;
            activePage = page;
            activeArea = area;
            activeBase = base;
            base.dataset.vcBase = "";
            area.dataset.vcArea = "";
            page.dataset.vcContent = "";
            applyShell(base, area, page);
            refreshChat(page);
            const members = page.querySelector(byPrefix("membersWrap"));
            if (activeMembers !== members) activeMembers?.removeAttribute("data-vc-members");
            activeMembers = members;
            if (members) members.dataset.vcMembers = "";
            if (activeRail !== rail) activeRail?.removeAttribute("data-vc-detached-rail");
            activeRail = rail;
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
            if (refreshNavigation()) {
                root.classList.add("vc-android-compact");
                captureLayout(activePage);
            }
        } else {
            root.classList.remove("vc-android-compact");
            reconcileShell();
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
        // Discord's own accessibility preference now controls its send button.
        // Do not synthesize Enter or inject a second send control.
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
            if (refreshNavigation()) {
                root.classList.add("vc-android-compact");
                captureLayout(activePage);
            }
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
            if (record.type === "attributes") {
                // Discord can rename an existing layout wrapper without
                // inserting/removing any DOM nodes. Ignore chat text/animation.
                const node = record.target;
                if (compactWindow && node !== root &&
                    (node === activeBase || node === activeArea || node === activePage ||
                        node === activeSidebar || node.parentElement === activeArea ||
                        chatMarkers.has(node) ||
                        node.matches?.(byPrefix("sidebar") + "," + byPrefix("page") + "," + byPrefix("chatContent") + "," + byPrefix("messagesWrapper")))) return schedule();
                continue;
            }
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
                if (node instanceof Element && (node.matches(relevant) || node.querySelector(relevant) ||
                    node.matches(historySelector) || node.querySelector(historySelector))) return schedule();
            }
        }
    }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    // Native also supplies the exact WebView width after navigation. This
    // initial value avoids a shrunken desktop viewport during startup.
    resizeDesktop(window.innerWidth);
    schedule();
}, { once: true });

// Touch-only compatibility for passive plugin indicators and deliberate
// long presses. Do not simulate clicks or interfere with selection, scrolling,
// interactive controls, or mouse/keyboard users.
let timer;
let held;
let origin;
let suppressClick;
let tip;
const interactive = 'button, a, input, textarea, select, [contenteditable="true"], [role="button"], [role="menuitem"], [role="switch"], [role="slider"], [tabindex]';
const excludedTouch = 'input, textarea, select, [contenteditable="true"], [data-vc-touch="native"], [data-vc-image-zoom]';
const pluginHint = '[data-vc-touch="tooltip"], [data-vc-touch="hover"], [class^="vc-"][aria-label], [class*=" vc-"][aria-label], [class^="vc-"][title], [class*=" vc-"][title], [class^="vc-"][aria-describedby], [class*=" vc-"][aria-describedby], [class^="vc-"] [aria-label], [class*=" vc-"] [aria-label]';
const menuTarget = '[data-vc-sidebar] [role="treeitem"], [data-vc-sidebar] a[href^="/channels/"], [id^="chat-messages-"] [class*="message_"]';
function clearHold() {
    clearTimeout(timer);
    origin = null;
    if (held) {
        held.classList.remove("vc-android-held");
        held.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }));
        held.dispatchEvent(new MouseEvent("mouseleave"));
        held = null;
    }
    tip?.remove();
    tip = null;
}
function showHover(target, event) {
    held = target;
    held.classList.add("vc-android-held");
    const position = { clientX: event.clientX, clientY: event.clientY };
    target.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, ...position }));
    target.dispatchEvent(new MouseEvent("mouseenter", position));
    // HTML title attributes have no reliable touch presentation. A small
    // viewport-bounded text-only fallback makes them readable without hover.
    const title = target.getAttribute("title");
    if (title) {
        tip = document.createElement("div");
        tip.className = "vc-android-touch-tip";
        tip.setAttribute("role", "tooltip");
        tip.textContent = title;
        tip.style.cssText = "position:fixed;z-index:2147483647;max-width:min(300px,calc(100vw - 16px));padding:8px 12px;border-radius:8px;background:var(--background-floating,#18191c);color:var(--text-normal,#fff);font-size:14px;overflow-wrap:anywhere;pointer-events:none;box-shadow:0 2px 12px #0006";
        document.body.append(tip);
        const box = target.getBoundingClientRect(), rect = tip.getBoundingClientRect();
        tip.style.left = Math.max(8, Math.min(box.left, innerWidth - rect.width - 8)) + "px";
        tip.style.top = Math.max(8, Math.min(box.bottom + 6, innerHeight - rect.height - 8)) + "px";
    }
}
document.addEventListener("pointerdown", e => {
    clearHold();
    suppressClick = null;
    if (e.pointerType !== "touch" || !e.isPrimary || !(e.target instanceof Element) || e.target.closest(excludedTouch)) return;
    const hint = e.target.closest(pluginHint);
    const menu = e.target.closest(menuTarget);
    // A plugin hint inside a message wins over the message's context menu.
    // Never steal a link or ordinary form/control activation.
    const action = e.target.closest(interactive);
    const target = hint ?? menu ?? e.target.closest(".vc-chatbar-button [role=button]");
    if (!target || (action && !target.contains(action) && !action.contains(target)) ||
        (action?.matches("a") && !target.closest("[data-vc-sidebar]"))) return;
    const passive = !!hint && !action;
    const canMenu = !hint && !!menu && (!action || target === action);
    // Don't convert an ordinary click inside a message into a context menu.
    if (action && !hint && !canMenu && !target.closest(".vc-chatbar-button")) return;
    origin = { event: e, target, passive, canMenu, pointerId: e.pointerId };
    timer = setTimeout(() => {
        if (!target.isConnected) return clearHold();
        showHover(target, e);
        suppressClick = { target, until: performance.now() + 1000 };
        if (canMenu) target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: e.clientX, clientY: e.clientY }));
    }, 450);
}, true);
document.addEventListener("contextmenu", e => {
    if (!e.isTrusted || !origin || !held?.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
}, true);
document.addEventListener("pointermove", e => {
    if (origin && e.pointerId === origin.pointerId &&
        Math.hypot(e.clientX - origin.event.clientX, e.clientY - origin.event.clientY) > 10) clearHold();
}, { capture: true, passive: true });
document.addEventListener("pointerup", e => {
    if (!origin || e.pointerId !== origin.pointerId) return;
    clearTimeout(timer);
    if (!held && origin.passive) showHover(origin.target, e);
    origin = null;
    // The passive hint stays until the next tap, scroll or Escape.
    // A long press blocks only its own trailing click.
}, true);
document.addEventListener("pointercancel", clearHold, true);
document.addEventListener("click", e => {
    if (suppressClick && performance.now() < suppressClick.until && e.detail &&
        suppressClick.target.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = null;
    }
}, true);
document.addEventListener("scroll", clearHold, { capture: true, passive: true });
document.addEventListener("keydown", e => { if (e.key === "Escape") clearHold(); });
window.addEventListener("blur", clearHold);
