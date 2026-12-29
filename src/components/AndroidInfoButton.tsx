/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Tooltip, useEffect, useRef, useState } from "@webpack/common";
import type { ReactNode } from "react";

// Explicitly opt in only for passive information, never destructive actions.
export function AndroidInfoButton({ text, label, children }: { text: ReactNode; label: string; children: ReactNode; }) {
    const ref = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (!open) return;
        const close = () => setOpen(false);
        const outside = (e: PointerEvent) => {
            if (!ref.current?.contains(e.target as Node)) close();
        };
        const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("scroll", close, true);
        document.addEventListener("keydown", key);
        window.addEventListener("blur", close);
        return () => {
            document.removeEventListener("pointerdown", outside, true);
            document.removeEventListener("scroll", close, true);
            document.removeEventListener("keydown", key);
            window.removeEventListener("blur", close);
        };
    }, [open]);
    return (
        <Tooltip key={String(open)} text={text} forceOpen={open || undefined} allowOverflow={false}>
            {props => (
                <button
                    onMouseEnter={props.onMouseEnter}
                    onMouseLeave={props.onMouseLeave}
                    type="button"
                    ref={ref}
                    data-vc-touch="native"
                    aria-label={label}
                    aria-expanded={open}
                    className="vc-android-info-button"
                    style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", color: "inherit", border: 0, minWidth: 28, minHeight: 28, padding: 4, touchAction: "manipulation", verticalAlign: "middle" }}
                    onClick={e => {
                        e.stopPropagation();
                        e.preventDefault();
                        setOpen(value => !value);
                    }}
                >
                    {children}
                </button>
            )}
        </Tooltip>
    );
}
