/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChatBarButton, ChatBarButtonData } from "@api/ChatButtons";
import { Button } from "@components/Button";
import { IconComponent } from "@utils/types";
import { Modal, openModal } from "@webpack/common";

const QuickReplyIcon: IconComponent = ({ height = 20, width = 20, className }) => (
    <svg aria-hidden="true" width={width} height={height} viewBox="0 0 24 24" className={className}>
        <path fill="currentColor" d="M10 4 2 12l8 8v-5c6 0 9 1 12 5-1-7-5-10-12-10z" />
    </svg>
);

export function makeAndroidQuickReplyButton(reply: (up: boolean) => void, edit: (up: boolean) => void): ChatBarButtonData {
    return {
        icon: QuickReplyIcon,
        render: ({ isMainChat, disabled }) => {
            if (!isMainChat || disabled) return null;
            return (
                <ChatBarButton tooltip="QuickReply actions" onClick={() => openModal(props => (
                    <Modal {...props} title="QuickReply">
                        <div style={{ display: "grid", gap: 8 }}>
                            {[
                                { label: "Reply to previous message", run: () => reply(true) },
                                { label: "Reply to next message", run: () => reply(false) },
                                { label: "Edit previous own message", run: () => edit(true) },
                                { label: "Edit next own message", run: () => edit(false) }
                            ].map(({ label, run }) => (
                                <Button key={label} variant="secondary" onClick={() => { props.onClose(); run(); }}>{label}</Button>
                            ))}
                        </div>
                    </Modal>
                ))} buttonProps={{ "aria-haspopup": "dialog" }}>
                    <QuickReplyIcon />
                </ChatBarButton>
            );
        }
    };
}
