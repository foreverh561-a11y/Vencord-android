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

import { ChatBarButton } from "@api/ChatButtons";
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
import { Channel, CloudUpload as TCloudUpload, RenderModalProps } from "@vencord/discord-types";
import { CloudUploadPlatform } from "@vencord/discord-types/enums";
import { findLazy } from "@webpack";
import { Constants, FluxDispatcher, lodash, Menu, MessageActions, Modal, openModal, PendingReplyStore, PermissionsBits, PermissionStore, RestAPI, SelectedChannelStore, showToast, SnowflakeUtils, useEffect, useRef, useState } from "@webpack/common";
import { ComponentType } from "react";

import { VoiceRecorderDesktop } from "./DesktopRecorder";
import { settings } from "./settings";
import { VoicePreview } from "./VoicePreview";
import { VoiceRecorderWeb } from "./WebRecorder";

const CloudUpload: typeof TCloudUpload = findLazy(m => m.prototype?.trackUploadFinished);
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

function canRecord(channel: Channel) {
    return !channel.guild_id || (PermissionStore.can(PermissionsBits.SEND_VOICE_MESSAGES, channel) && PermissionStore.can(PermissionsBits.SEND_MESSAGES, channel));
}

function openRecorder(channelId: string) {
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
        render: ({ channel, isMainChat, disabled }) => {
            if (!isMainChat || disabled || !canRecord(channel)) return null;
            return (
                <ChatBarButton tooltip="Record voice message" onClick={() => openRecorder(channel.id)}>
                    <Microphone width={24} height={24} />
                </ChatBarButton>
            );
        }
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

type AudioMetadata = {
    waveform: string,
    duration: number,
};
const EMPTY_META: AudioMetadata = {
    waveform: "AAAAAAAAAAAA",
    duration: 1,
};

async function sendAudio(channelId: string, blob: Blob, meta: AudioMetadata) {
    const reply = PendingReplyStore.getPendingReply(channelId);

    const upload = new CloudUpload({
        file: new File([blob], "voice-message.ogg", { type: "audio/ogg; codecs=opus" }),
        isThumbnail: false,
        platform: CloudUploadPlatform.WEB,
    }, channelId);

    await new Promise<void>((resolve, reject) => {
        upload.on("complete", () => resolve());
        upload.on("error", reject);
        Promise.resolve(upload.upload()).catch(reject);
    });

    await RestAPI.post({
        url: Constants.Endpoints.MESSAGES(channelId),
        body: {
            flags: 1 << 13,
            channel_id: channelId,
            content: "",
            nonce: SnowflakeUtils.fromTimestamp(Date.now()),
            sticker_ids: [],
            type: 0,
            attachments: [{
                id: "0",
                filename: upload.filename,
                uploaded_filename: upload.uploadedFilename,
                waveform: meta.waveform,
                duration_secs: meta.duration,
            }],
            message_reference: reply ? MessageActions.getSendMessageOptionsForReply(reply)?.messageReference : null,
        }
    });
    if (reply && PendingReplyStore.getPendingReply(channelId) === reply)
        FluxDispatcher.dispatch({ type: "DELETE_PENDING_REPLY", channelId });
}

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

        const audioContext = new OfflineAudioContext(1, 1, 24000);
        const audioBuffer = await audioContext.decodeAudioData(await blob.arrayBuffer());
        const channelData = audioBuffer.getChannelData(0);

        // average the samples into much lower resolution bins, maximum of 256 total bins
        const bins = new Uint8Array(lodash.clamp(Math.floor(audioBuffer.duration * 10), Math.min(32, channelData.length), 256));
        const samplesPerBin = Math.floor(channelData.length / bins.length);

        // Get root mean square of each bin
        for (let binIdx = 0; binIdx < bins.length; binIdx++) {
            let squares = 0;
            for (let sampleOffset = 0; sampleOffset < samplesPerBin; sampleOffset++) {
                const sampleIdx = binIdx * samplesPerBin + sampleOffset;
                squares += channelData[sampleIdx] ** 2;
            }
            bins[binIdx] = ~~(Math.sqrt(squares / samplesPerBin) * 0xFF);
        }

        // Normalize bins with easing
        const maxBin = Math.max(...bins);
        const ratio = !maxBin ? 0 : 1 + (0xFF / maxBin - 1) * Math.min(1, 100 * (maxBin / 0xFF) ** 3);
        for (let i = 0; i < bins.length; i++) bins[i] = Math.min(0xFF, ~~(bins[i] * ratio));

        return {
            waveform: window.btoa(String.fromCharCode(...bins)),
            duration: audioBuffer.duration,
        };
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
                        if (IS_ANDROID && SelectedChannelStore.getChannelId() !== channelId) {
                            showToast({ text: "Return to the original channel before sending.", variant: "critical" });
                            return;
                        }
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
                    disabled: !blob || isRecording || busy || decoding || !!metaError || (IS_ANDROID && !!isUnsupportedFormat)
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
            ) : IS_ANDROID && blobUrl && !isRecording ? (
                <audio key={blobUrl} controls src={blobUrl} style={{ width: "100%" }} />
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
