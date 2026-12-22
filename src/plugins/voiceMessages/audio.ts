/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Channel, CloudUpload as TCloudUpload } from "@vencord/discord-types";
import { ChannelType, CloudUploadPlatform, MessageFlags } from "@vencord/discord-types/enums";
import { findLazy } from "@webpack";
import { Constants, FluxDispatcher, MessageActions, PendingReplyStore, PermissionsBits, PermissionStore, RestAPI, SnowflakeUtils } from "@webpack/common";

const CloudUpload: typeof TCloudUpload = findLazy(m => m.prototype?.trackUploadFinished);

export function canRecord(channel: Channel) {
    if (!IS_ANDROID) return !channel.guild_id || (PermissionStore.can(PermissionsBits.SEND_VOICE_MESSAGES, channel) && PermissionStore.can(PermissionsBits.SEND_MESSAGES, channel));
    if (channel.type === ChannelType.DM || channel.type === ChannelType.GROUP_DM) return !channel.isSystemDM();
    if (!channel.guild_id) return false;

    const thread = channel.isThread();
    if (thread && channel.isArchivedLockedThread()) return false;
    if (!thread && ![ChannelType.GUILD_TEXT, ChannelType.GUILD_ANNOUNCEMENT, ChannelType.GUILD_VOICE, ChannelType.GUILD_STAGE_VOICE].includes(channel.type)) return false;
    // SEND_VOICE_MESSAGES is bit 46 even when the web client omits its named constant.
    const voice = PermissionsBits.SEND_VOICE_MESSAGES ?? (1n << 46n);
    return PermissionStore.can(voice, channel)
        && PermissionStore.can(thread ? PermissionsBits.SEND_MESSAGES_IN_THREADS : PermissionsBits.SEND_MESSAGES, channel);
}

export type AudioMetadata = {
    waveform: string,
    duration: number,
};
export const EMPTY_META: AudioMetadata = {
    waveform: "AAAAAAAAAAAA",
    duration: 1,
};

export async function sendAudio(channelId: string, blob: Blob, meta: AudioMetadata, canSend?: () => boolean) {
    if (canSend && !canSend()) throw new Error("Channel is no longer available");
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

    if (canSend && !canSend()) throw new Error("Channel is no longer available");
    await RestAPI.post({
        url: Constants.Endpoints.MESSAGES(channelId),
        body: {
            flags: MessageFlags.IS_VOICE_MESSAGE,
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

export async function getAudioMetadata(blob: Blob): Promise<AudioMetadata> {
    const audioContext = new OfflineAudioContext(1, 1, 24000);
    const audioBuffer = await audioContext.decodeAudioData(await blob.arrayBuffer());
    const channelData = audioBuffer.getChannelData(0);

    // average the samples into much lower resolution bins, maximum of 256 total bins
    const bins = new Uint8Array(Math.min(256, Math.max(Math.floor(audioBuffer.duration * 10), Math.min(32, channelData.length))));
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
}
