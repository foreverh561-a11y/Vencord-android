/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { copyWithToast } from "@utils/discord";
import type { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, showToast, useState } from "@webpack/common";

interface EditorProps {
    modal: RenderModalProps;
    initialText: string;
    readOnly: boolean;
}

const TextEditor = ErrorBoundary.wrap(({ modal, initialText, readOnly }: EditorProps) => {
    const [text, setText] = useState(initialText);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const title = readOnly ? "Export Vencord settings" : "Edit QuickCSS";

    async function apply() {
        setBusy(true);
        try {
            if (readOnly) await copyWithToast(text, "Settings copied");
            else await VencordNative.quickCss.set(text);
            modal.onClose();
        } catch {
            setError(readOnly
                ? "Clipboard access failed. Select and copy the text manually."
                : "Could not save QuickCSS. Check that the file is under 1 MiB and try again.");
            setBusy(false);
        }
    }

    return (
        <Modal
            {...modal}
            title={title}
            subtitle={readOnly ? "Keep this backup private. Save the copied text as a JSON file to import it later." : undefined}
            size="lg"
            actions={[
                { text: readOnly ? "Close" : "Cancel", variant: "secondary", onClick: modal.onClose },
                { text: readOnly ? "Copy JSON" : "Save", variant: "primary", onClick: apply, disabled: busy }
            ]}
            notice={error ? { message: error, type: "critical" } : undefined}
        >
            <textarea
                aria-label={title}
                className="vc-settings-theme-links"
                style={{ fontFamily: "monospace", height: "45dvh", lineHeight: 1.4, userSelect: "text", whiteSpace: "pre-wrap" }}
                value={text}
                readOnly={readOnly || busy}
                onChange={e => setText(e.currentTarget.value)}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
            />
        </Modal>
    );
}, { noop: false });

export async function openQuickCssEditor() {
    try {
        const css = await VencordNative.quickCss.get();
        openModal(modal => <TextEditor modal={modal} initialText={css} readOnly={false} />);
    } catch {
        showToast({ text: "Could not open QuickCSS", variant: "critical" });
    }
}

export function openSettingsExport(backup: string) {
    openModal(modal => <TextEditor modal={modal} initialText={backup} readOnly />);
}
