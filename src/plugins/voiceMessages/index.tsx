/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2023 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import "./styles.css";

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Microphone } from "@components/Icons";
import { Link } from "@components/Link";
import { Margins } from "@components/margins";
import { Paragraph } from "@components/Paragraph";
import { Devs } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import { useAwaiter } from "@utils/react";
import definePlugin from "@utils/types";
import { chooseFile } from "@utils/web";
import { RenderModalProps } from "@vencord/discord-types";
import { FluxDispatcher, Menu, Modal, openModal, showToast, useEffect, useRef, useState } from "@webpack/common";
import { ComponentType } from "react";

import { AndroidVoiceButton } from "./AndroidVoiceButton";
import { canRecord, EMPTY_META, getAudioMetadata, sendAudio } from "./audio";
import { VoiceRecorderDesktop } from "./DesktopRecorder";
import { settings } from "./settings";
import { VoicePreview } from "./VoicePreview";
import { VoiceRecorderWeb } from "./WebRecorder";

export const cl = classNameFactory("vc-vmsg-");
export type VoiceRecorder = ComponentType<{
    setAudioBlob(blob: Blob): void;
    onRecordingChange(recording: boolean): void;
}>;

export interface VoiceMessageProps {
    src: string;
    waveform: string;
}
export let VoiceMessage: ComponentType<VoiceMessageProps> = () => null;

const VoiceRecorder = IS_DISCORD_DESKTOP ? VoiceRecorderDesktop : VoiceRecorderWeb;

function openRecorder(channelId: string) {
    if (IS_ANDROID) return FluxDispatcher.dispatch({ type: "VENCORD_OPEN_VOICE", channelId });

    openModal(modalProps => <VoiceMessageModal modalProps={modalProps} channelId={channelId} />, {
        onCloseCallback: () => FluxDispatcher.dispatch({ type: "VENCORD_STOP_RECORDING" })
    });
}

const ctxMenuPatch: NavContextMenuPatchCallback = (children, props) => {
    if (!props.channel || !canRecord(props.channel)) return;

    children.push(
        <Menu.MenuItem
            id="vc-send-vmsg"
            iconLeft={Microphone}
            leadingAccessory={{
                type: "icon",
                icon: Microphone
            }}
            label="Send Voice Message"
            action={() => openRecorder(props.channel.id)}
        />
    );
};

export default definePlugin({
    name: "VoiceMessages",
    description: "Record and send voice messages. Tap the microphone on Android or right-click the upload button and choose Send Voice Message.",
    tags: ["Voice"],
    authors: [Devs.Ven, Devs.Vap, Devs.Nickyux],
    settings,

    chatBarButton: IS_ANDROID ? {
        icon: Microphone,
        render: AndroidVoiceButton
    } : undefined,

    patches: [
        {
            find: "#{intl::VOICE_MESSAGES_A11Y_LABEL}",
            replacement: {
                match: /(?<=\i=)(?=\i\.memo\(.{0,50}?=1,onVolumeChange:[^}]+?waveform:[^}]+?playbackCacheKey:)/,
                replace: "$self.VoiceMessage=",
            }
        }
    ],

    set VoiceMessage(value) {
        VoiceMessage = value;
    },

    contextMenus: {
        "channel-attach": ctxMenuPatch
    }
});

function useObjectUrl() {
    const [url, setUrl] = useState<string>();
    const setWithFree = (blob: Blob) => {
        if (url)
            URL.revokeObjectURL(url);
        setUrl(URL.createObjectURL(blob));
    };

    return [url, setWithFree] as const;
}

function VoiceMessageModal({ modalProps, channelId }: { modalProps: RenderModalProps; channelId: string; }) {
    const sending = useRef(false);
    const [busy, setBusy] = useState(false);
    const [isRecording, setRecording] = useState(false);
    const [blob, setBlob] = useState<Blob>();
    const [blobUrl, setBlobUrl] = useObjectUrl();

    useEffect(() => () => {
        if (blobUrl)
            URL.revokeObjectURL(blobUrl);
    }, [blobUrl]);

    const [meta, metaError, decoding] = useAwaiter(async () => {
        if (!blob) return EMPTY_META;

        return getAudioMetadata(blob);
    }, {
        deps: [blob],
        fallbackValue: EMPTY_META,
    });

    const isUnsupportedFormat = blob && (
        !blob.type.startsWith("audio/ogg")
        || blob.type.includes("codecs") && !blob.type.includes("opus")
    );

    return (
        <Modal
            {...modalProps}
            title="Record Voice Message"
            actions={[
                { text: "Cancel", variant: "secondary", onClick: modalProps.onClose, disabled: busy },
                {
                    text: busy ? "Sending…" : "Send",
                    variant: "primary",
                    onClick: async () => {
                        if (!blob || sending.current || isRecording || decoding || metaError) return;
                        sending.current = true;
                        setBusy(true);
                        try {
                            await sendAudio(channelId, blob, meta);
                            modalProps.onClose();
                        } catch {
                            sending.current = false;
                            setBusy(false);
                            showToast({ text: "Could not send voice message. Check the channel before retrying.", variant: "critical" });
                        }
                    },
                    disabled: !blob || isRecording || busy || decoding || !!metaError
                }
            ]}
        >
            <div className={cl("buttons")} inert={busy}>
                <VoiceRecorder
                    setAudioBlob={blob => {
                        setBlob(blob);
                        setBlobUrl(blob);
                    }}
                    onRecordingChange={setRecording}
                />

                <Button
                    disabled={isRecording || busy}
                    onClick={async () => {
                        const file = await chooseFile("audio/*");
                        if (file) {
                            setBlob(file);
                            setBlobUrl(file);
                        }
                    }}
                >
                    Upload File
                </Button>
            </div>

            <Heading className={Margins.bottom8}>Preview</Heading>
            {metaError && !isRecording ? (
                <Paragraph className={cl("error")}>Failed to parse selected audio file: {metaError.message}</Paragraph>
            ) : (
                <VoicePreview src={blobUrl} waveform={meta.waveform} recording={isRecording} />
            )}

            {isUnsupportedFormat && (
                <Card variant="warning" className={Margins.top16} defaultPadding>
                    <Paragraph>Voice Messages have to be OggOpus to be playable on iOS. This file is <code>{blob.type}</code> so it will not be playable on iOS.</Paragraph>

                    <Paragraph className={Margins.top8}>
                        To fix it, first convert it to OggOpus, for example using the <Link href="https://convertio.co/mp3-opus/">convertio web converter</Link>
                    </Paragraph>
                </Card>
            )}
        </Modal>
    );
}
