# Android plugin audit

All 189 stock definitions including core and API modules. Fully compatible requires end-to-end device verification. None are certified at that level. Partially compatible indicates limited functionality or fixture evidence. Untested entries are bundled, with areas for review inferred from source references. Unsupported modules are excluded with their build policy reason. Regenerate with `node scripts/androidAudit.mjs`.

| Plugin and source | Status | Evidence or remaining checks |
| --- | --- | --- |
| [AccountPanelServerProfile](../src/plugins/accountPanelServerProfile) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [AddAttachments](../src/plugins/addAttachments) | Untested | Needs Android verification of network and CSP. |
| [AlwaysAnimate](../src/plugins/alwaysAnimate) | Untested | Needs Android verification of live Webpack patch. |
| [AlwaysExpandRoles](../src/plugins/alwaysExpandRoles) | Partially compatible | Activation and patch registration tested after reload. Live profile behavior pending. |
| [AlwaysTrust](../src/plugins/alwaysTrust) | Unsupported | The Android build keeps Discord's link and download warnings. |
| [AnonymiseFileNames](../src/plugins/anonymiseFileNames) | Untested | Needs Android verification of live Webpack patch. |
| [AutoDNDWhilePlaying](../src/plugins/autoDndWhilePlaying.desktop) | Unsupported | Requires Electron or Vesktop. |
| [BadgeAPI](../src/plugins/_api/badges) | Untested | Needs Android verification of context menu, modal geometry, desktop API branch, network and CSP, live Webpack patch. |
| [BetterFolders](../src/plugins/betterFolders) | Untested | Needs Android verification of live Webpack patch. |
| [BetterGifAltText](../src/plugins/betterGifAltText) | Untested | Needs Android verification of live Webpack patch. |
| [BetterGifPicker](../src/plugins/betterGifPicker) | Untested | Needs Android verification of live Webpack patch. |
| [BetterRoleContext](../src/plugins/betterRoleContext) | Untested | Needs Android verification of clipboard, context menu, live Webpack patch. |
| [BetterRoleDot](../src/plugins/betterRoleDot) | Untested | Needs Android verification of live Webpack patch. |
| [BetterSearch](../src/plugins/betterSearch) | Untested | Needs Android verification of live Webpack patch. |
| [BetterSessions](../src/plugins/betterSessions) | Unsupported | The Android build skips device session tracking. |
| [BetterSettings](../src/plugins/betterSettings) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [BetterUploadButton](../src/plugins/betterUploadButton) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [BetterYouTubeEmbeds](../src/plugins/betterYoutubeEmbeds.desktop) | Unsupported | Requires Electron or Vesktop. |
| [BiggerStreamPreview](../src/plugins/biggerStreamPreview) | Untested | Needs Android verification of context menu. |
| [BlockPhoenix](../src/plugins/_core/blockPhoenix.discordDesktop.tsx) | Unsupported | Requires Discord Desktop. |
| [BlurNSFW](../src/plugins/blurNsfw) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [CallTimer](../src/plugins/callTimer) | Untested | Needs Android verification of live Webpack patch. |
| [CharacterCounter](../src/plugins/characterCounter) | Untested | Needs Android verification of live Webpack patch. |
| [ChatInputButtonAPI](../src/plugins/_api/chatButtons.ts) | Untested | Needs Android verification of live Webpack patch. |
| [ClearURLs](../src/plugins/clearURLs) | Untested | Needs Android verification of network and CSP. |
| [ClientTheme](../src/plugins/clientTheme) | Untested | Needs Android verification of network and CSP. |
| [ColorSighted](../src/plugins/colorSighted) | Untested | Needs Android verification of live Webpack patch. |
| [CommandsAPI](../src/plugins/_api/commands.ts) | Untested | Needs Android verification of live Webpack patch. |
| [ConcatenatedComponentExtractor](../src/plugins/_core/concatenatedComponentExtractor.tsx) | Untested | Needs Android verification of live Webpack patch. |
| [ConsoleJanitor](../src/plugins/consoleJanitor) | Untested | Needs Android verification of live Webpack patch. |
| [ConsoleShortcuts](../src/plugins/consoleShortcuts) | Unsupported | WebView debugging and console helpers are disabled. |
| [ContextMenuAPI](../src/plugins/_api/contextMenu.ts) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [CopyEmojiMarkdown](../src/plugins/copyEmojiMarkdown) | Untested | Needs Android verification of context menu. |
| [CopyFileContents](../src/plugins/copyFileContents) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [CopyUserURLs](../src/plugins/copyUserURLs) | Untested | Needs Android verification of clipboard, context menu. |
| [CrashHandler](../src/plugins/crashHandler) | Untested | Needs Android verification of notifications, live Webpack patch. |
| [CustomCommands](../src/plugins/customCommands) | Untested | Needs Android verification of modal geometry. |
| [CustomIdle](../src/plugins/customIdle) | Untested | Needs Android verification of live Webpack patch. |
| [CustomRPC](../src/plugins/customRPC) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [Dearrow](../src/plugins/dearrow) | Untested | Needs Android verification of hover or tooltip, network and CSP, live Webpack patch. |
| [Decor](../src/plugins/decor) | Unsupported | Requires third-party authorization and token storage. |
| [DevCompanion](../src/plugins/devCompanion.dev) | Unsupported | Developer tools are disabled in the APK. |
| [DirectFileDownload](../src/plugins/directFileDownload.desktop) | Unsupported | Requires Electron or Vesktop. |
| [DisableCallIdle](../src/plugins/disableCallIdle) | Untested | Needs Android verification of live Webpack patch. |
| [DisableDeepLinks](../src/plugins/noDeepLinks.web) | Untested | Needs Android verification of live Webpack patch. |
| [DontRoundMyTimestamps](../src/plugins/dontRoundMyTimestamps) | Untested | Needs Android verification of plugin behavior in a live session. |
| [DynamicImageModalAPI](../src/plugins/_api/dynamicImageModalApi.ts) | Untested | Needs Android verification of live Webpack patch. |
| [EditUsers](../src/plugins/editUsers) | Untested | Needs Android verification of file handling, context menu, modal geometry, network and CSP, live Webpack patch. |
| [Experiments](../src/plugins/experiments) | Untested | Needs Android verification of live Webpack patch. |
| [ExpressionManager](../src/plugins/expressionManager) | Untested | Needs Android verification of context menu, hover or tooltip, modal geometry, desktop API branch, network and CSP, live Webpack patch. |
| [F8Break](../src/plugins/f8break) | Unsupported | Requires developer tools. |
| [FakeNitro](../src/plugins/fakeNitro) | Untested | Needs Android verification of modal geometry, network and CSP, live Webpack patch. |
| [FakeProfileThemes](../src/plugins/fakeProfileThemes) | Untested | Needs Android verification of live Webpack patch. |
| [FavoriteEmojiFirst](../src/plugins/favEmojiFirst) | Untested | Needs Android verification of live Webpack patch. |
| [FixCodeblockGap](../src/plugins/fixCodeblockGap) | Untested | Needs Android verification of live Webpack patch. |
| [FixDiscordCss](../src/plugins/_core/fixDiscordCss.ts) | Untested | Needs Android verification of plugin behavior in a live session. |
| [FixImagesQuality](../src/plugins/fixImagesQuality) | Untested | Needs Android verification of live Webpack patch. |
| [FixSpotifyEmbeds](../src/plugins/fixSpotifyEmbeds.desktop) | Unsupported | Requires Electron or Vesktop. |
| [ForceOwnerCrown](../src/plugins/forceOwnerCrown) | Untested | Needs Android verification of live Webpack patch. |
| [FriendInvites](../src/plugins/friendInvites) | Untested | Needs Android verification of plugin behavior in a live session. |
| [FullSearchContext](../src/plugins/fullSearchContext) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [GameActivityToggle](../src/plugins/gameActivityToggle) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [GifPaste](../src/plugins/gifPaste) | Untested | Needs Android verification of live Webpack patch. |
| [GifProviderSwitcher](../src/plugins/gifProviderSwitcher) | Untested | Needs Android verification of network and CSP, live Webpack patch. |
| [GreetStickerPicker](../src/plugins/greetStickerPicker) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [HideMedia](../src/plugins/hideAttachments) | Untested | Needs Android verification of live Webpack patch. |
| [IgnoreActivities](../src/plugins/ignoreActivities) | Untested | Needs Android verification of context menu, hover or tooltip, live Webpack patch. |
| [ImageFilename](../src/plugins/imageFilename) | Untested | Needs Android verification of live Webpack patch. |
| [ImageLink](../src/plugins/imageLink) | Untested | Needs Android verification of live Webpack patch. |
| [ImageZoom](../src/plugins/imageZoom) | Untested | Needs Android verification of context menu, keyboard, live Webpack patch. |
| [ImplicitRelationships](../src/plugins/implicitRelationships) | Untested | Needs Android verification of live Webpack patch. |
| [IrcColors](../src/plugins/ircColors) | Untested | Needs Android verification of live Webpack patch. |
| [JumpToTop](../src/plugins/jumpToTop) | Untested | Needs Android verification of live Webpack patch. |
| [KeepCurrentChannel](../src/plugins/keepCurrentChannel) | Untested | Needs Android verification of live Webpack patch. |
| [LoadingQuotes](../src/plugins/loadingQuotes) | Untested | Needs Android verification of live Webpack patch. |
| [MemberCount](../src/plugins/memberCount) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [MemberListDecoratorsAPI](../src/plugins/_api/memberListDecorators) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [MentionAvatars](../src/plugins/mentionAvatars) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [MessageAccessoriesAPI](../src/plugins/_api/messageAccessories.ts) | Untested | Needs Android verification of live Webpack patch. |
| [MessageClickActions](../src/plugins/messageClickActions) | Untested | Needs Android verification of keyboard. |
| [MessageDecorationsAPI](../src/plugins/_api/messageDecorations) | Untested | Needs Android verification of live Webpack patch. |
| [MessageEventsAPI](../src/plugins/_api/messageEvents.ts) | Untested | Needs Android verification of live Webpack patch. |
| [MessageLatency](../src/plugins/messageLatency) | Partially compatible | Touch, hover and live formatting exercised with fixture stores. Live tooltip pending. |
| [MessageLinkEmbeds](../src/plugins/messageLinkEmbeds) | Untested | Needs Android verification of live Webpack patch. |
| [MessageLogger](../src/plugins/messageLogger) | Untested | Needs Android verification of context menu, hover or tooltip, modal geometry, live Webpack patch. |
| [MessagePopoverAPI](../src/plugins/_api/messagePopover.ts) | Untested | Needs Android verification of live Webpack patch. |
| [MessageUpdaterAPI](../src/plugins/_api/messageUpdater.ts) | Untested | Needs Android verification of live Webpack patch. |
| [MoreQuickReactions](../src/plugins/moreQuickReactions) | Untested | Needs Android verification of live Webpack patch. |
| [MusicRichPresence](../src/plugins/musicRichPresence) | Unsupported | The APK omits scrobbler API keys, native helpers and CSP overrides. |
| [MutedServersActivityBadge](../src/plugins/mutedServersActivityBadge) | Untested | Needs Android verification of live Webpack patch. |
| [MutualGroupDMs](../src/plugins/mutualGroupDMs) | Untested | Needs Android verification of live Webpack patch. |
| [NewGuildSettings](../src/plugins/newGuildSettings) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [NoBlockedMessages](../src/plugins/noBlockedMessages) | Untested | Needs Android verification of live Webpack patch. |
| [NoDevtoolsWarning](../src/plugins/noDevtoolsWarning) | Unsupported | The Android build keeps Discord's developer tools protections. |
| [NoF1](../src/plugins/noF1) | Untested | Needs Android verification of live Webpack patch. |
| [NoMaskedUrlPaste](../src/plugins/noMaskedUrlPaste) | Untested | Needs Android verification of live Webpack patch. |
| [NoMiddleClickPaste](../src/plugins/noMiddleClickPaste) | Untested | Needs Android verification of plugin behavior in a live session. |
| [NoMosaic](../src/plugins/noMosaic) | Untested | Needs Android verification of live Webpack patch. |
| [NoOnboardingDelay](../src/plugins/noOnboardingDelay) | Untested | Needs Android verification of live Webpack patch. |
| [NoPendingCount](../src/plugins/noPendingCount) | Untested | Needs Android verification of live Webpack patch. |
| [NoProfileThemes](../src/plugins/noProfileThemes) | Untested | Needs Android verification of live Webpack patch. |
| [NoReplyMention](../src/plugins/noReplyMention) | Untested | Needs Android verification of live Webpack patch. |
| [NoServerEmojis](../src/plugins/noServerEmojis) | Untested | Needs Android verification of live Webpack patch. |
| [NoSystemBadge](../src/plugins/noSystemBadge.discordDesktop) | Unsupported | Requires Discord Desktop. |
| [NoTrack](../src/plugins/_core/noTrack.ts) | Untested | Needs Android verification of live Webpack patch. |
| [NoTypingAnimation](../src/plugins/noTypingAnimation) | Untested | Needs Android verification of live Webpack patch. |
| [NoUnblockToJump](../src/plugins/noUnblockToJump) | Untested | Needs Android verification of live Webpack patch. |
| [NoticesAPI](../src/plugins/_api/notices.ts) | Untested | Needs Android verification of live Webpack patch. |
| [NotificationVolume](../src/plugins/notificationVolume) | Untested | Needs Android verification of live Webpack patch. |
| [OnePingPerDM](../src/plugins/onePingPerDM) | Untested | Needs Android verification of live Webpack patch. |
| [OpenInApp](../src/plugins/openInApp) | Unsupported | The Android bridge accepts only HTTPS links. |
| [OverrideForumDefaults](../src/plugins/overrideForumDefaults) | Untested | Needs Android verification of live Webpack patch. |
| [PauseInvitesForever](../src/plugins/pauseInvitesForever) | Untested | Needs Android verification of live Webpack patch. |
| [PermissionFreeWill](../src/plugins/permissionFreeWill) | Untested | Needs Android verification of live Webpack patch. |
| [PermissionsViewer](../src/plugins/permissionsViewer) | Untested | Needs Android verification of clipboard, context menu, hover or tooltip, modal geometry, live Webpack patch. |
| [PictureInPicture](../src/plugins/pictureInPicture) | Unsupported | The app has no picture-in-picture integration. |
| [PinDMs](../src/plugins/pinDms) | Untested | Needs Android verification of context menu, modal geometry, live Webpack patch. |
| [PlainFolderIcon](../src/plugins/plainFolderIcon) | Untested | Needs Android verification of live Webpack patch. |
| [PlatformIndicators](../src/plugins/platformIndicators) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [PreviewMessage](../src/plugins/previewMessage) | Untested | Needs Android verification of plugin behavior in a live session. |
| [QuickMention](../src/plugins/quickMention) | Untested | Needs Android verification of plugin behavior in a live session. |
| [QuickReply](../src/plugins/quickReply) | Untested | Android touch controls added; live reply/edit and keyboard behavior pending. |
| [ReactErrorDecoder](../src/plugins/reactErrorDecoder) | Untested | Needs Android verification of network and CSP, live Webpack patch. |
| [ReadAllNotificationsButton](../src/plugins/readAllNotificationsButton) | Untested | Needs Android verification of hover or tooltip. |
| [RelationshipNotifier](../src/plugins/relationshipNotifier) | Untested | Needs Android verification of notifications, live Webpack patch. |
| [ReplaceGoogleSearch](../src/plugins/replaceGoogleSearch) | Untested | Needs Android verification of context menu. |
| [ReplyTimestamp](../src/plugins/replyTimestamp) | Untested | Needs Android verification of live Webpack patch. |
| [RevealAllSpoilers](../src/plugins/revealAllSpoilers) | Untested | Needs Android verification of live Webpack patch. |
| [ReverseImageSearch](../src/plugins/reverseImageSearch) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [ReviewDB](../src/plugins/reviewDB) | Unsupported | Requires third-party authorization and token storage. |
| [RoleColorEverywhere](../src/plugins/roleColorEverywhere) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [SecretRingToneEnabler](../src/plugins/secretRingTone) | Untested | Needs Android verification of live Webpack patch. |
| [SendTimestamps](../src/plugins/sendTimestamps) | Untested | Needs Android verification of modal geometry. |
| [ServerInfo](../src/plugins/serverInfo) | Untested | Needs Android verification of context menu, hover or tooltip, modal geometry. |
| [ServerListAPI](../src/plugins/_api/serverList.ts) | Untested | Needs Android verification of live Webpack patch. |
| [ServerListIndicators](../src/plugins/serverListIndicators) | Untested | Needs Android verification of plugin behavior in a live session. |
| [Settings](../src/plugins/_core/settings.tsx) | Partially compatible | Offline Webpack section injection and preference reload tested. Live Discord UI pending. |
| [ShikiCodeblocks](../src/plugins/shikiCodeblocks.desktop) | Unsupported | Requires Electron or Vesktop. |
| [ShowAllMessageButtons](../src/plugins/showAllMessageButtons) | Untested | Needs Android verification of live Webpack patch. |
| [ShowConnections](../src/plugins/showConnections) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [ShowHiddenChannels](../src/plugins/showHiddenChannels) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [ShowHiddenThings](../src/plugins/showHiddenThings) | Untested | Needs Android verification of live Webpack patch. |
| [ShowMeYourName](../src/plugins/showMeYourName) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [ShowTimeoutDuration](../src/plugins/showTimeoutDuration) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [SilentMessageToggle](../src/plugins/silentMessageToggle) | Untested | Needs Android verification of plugin behavior in a live session. |
| [SilentTyping](../src/plugins/silentTyping) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [SortFriendRequests](../src/plugins/sortFriendRequests) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [SpotifyControls](../src/plugins/spotifyControls) | Unsupported | Requires access to the linked Spotify account token. |
| [SpotifyCrack](../src/plugins/spotifyCrack) | Untested | Needs Android verification of live Webpack patch. |
| [SpotifyShareCommands](../src/plugins/spotifyShareCommands) | Untested | Needs Android verification of plugin behavior in a live session. |
| [StartupTimings](../src/plugins/startupTimings) | Untested | Needs Android verification of plugin behavior in a live session. |
| [StickerPaste](../src/plugins/stickerPaste) | Untested | Needs Android verification of live Webpack patch. |
| [StreamerModeOnStream](../src/plugins/streamerModeOnStream) | Unsupported | Screen sharing is unavailable. |
| [SuperReactionTweaks](../src/plugins/superReactionTweaks) | Untested | Needs Android verification of live Webpack patch. |
| [SupportHelper](../src/plugins/_core/supportHelper.tsx) | Untested | Needs Android verification of modal geometry, desktop API branch, live Webpack patch. |
| [TextReplace](../src/plugins/textReplace) | Untested | Needs Android verification of hover or tooltip. |
| [ThemeAttributes](../src/plugins/themeAttributes) | Untested | Needs Android verification of live Webpack patch. |
| [Translate](../src/plugins/translate) | Unsupported | Provider keys and session settings are excluded from this APK. |
| [TypingIndicator](../src/plugins/typingIndicator) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [TypingTweaks](../src/plugins/typingTweaks) | Untested | Needs Android verification of live Webpack patch. |
| [USRBG](../src/plugins/usrbg) | Untested | Needs Android verification of network and CSP, live Webpack patch. |
| [Unindent](../src/plugins/unindent) | Untested | Needs Android verification of live Webpack patch. |
| [UnlockedAvatarZoom](../src/plugins/unlockedAvatarZoom) | Untested | Needs Android verification of live Webpack patch. |
| [UnsuppressEmbeds](../src/plugins/unsuppressEmbeds) | Untested | Needs Android verification of context menu. |
| [UserMessagesPronouns](../src/plugins/userMessagesPronouns) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [UserSettingsAPI](../src/plugins/_api/userSettings.ts) | Untested | Needs Android verification of live Webpack patch. |
| [UserVoiceShow](../src/plugins/userVoiceShow) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [ValidReply](../src/plugins/validReply) | Untested | Needs Android verification of hover or tooltip, live Webpack patch. |
| [ValidUser](../src/plugins/validUser) | Untested | Needs Android verification of context menu, hover or tooltip, live Webpack patch. |
| [VcNarrator](../src/plugins/vcNarrator) | Unsupported | WebView does not provide the required speech synthesis API. |
| [VencordToolbox](../src/plugins/vencordToolbox) | Untested | Needs Android verification of desktop API branch, live Webpack patch. |
| [VesktopPatches](../src/plugins/_core/vesktopPatches.vesktop.tsx) | Unsupported | Requires Vesktop. |
| [ViewIcons](../src/plugins/viewIcons) | Untested | Needs Android verification of context menu, live Webpack patch. |
| [ViewRaw](../src/plugins/viewRaw) | Untested | Needs Android verification of context menu, modal geometry. |
| [VoiceChatDoubleClick](../src/plugins/vcDoubleClick) | Untested | Needs Android verification of live Webpack patch. |
| [VoiceDownload](../src/plugins/voiceDownload) | Partially compatible | Android export supports Discord CDN attachments up to 4 MiB. Live CDN access and picker pending. |
| [VoiceMessages](../src/plugins/voiceMessages) | Partially compatible | Recorder, Opus and simulated DM, group and guild delivery tested. Live upload and device routing pending. |
| [VolumeBooster](../src/plugins/volumeBooster) | Untested | Needs Android verification of audio, desktop API branch, live Webpack patch. |
| [WebContextMenus](../src/plugins/webContextMenus.web) | Unsupported | Requires clipboard and download actions unavailable in WebView. |
| [WebKeybinds](../src/plugins/webKeybinds.web) | Untested | Needs Android verification of keyboard, live Webpack patch. |
| [WebPWA](../src/plugins/webPWA.browser) | Unsupported | Requires a full browser or an extension. |
| [WebRichPresence (arRPC)](../src/plugins/arRPC.web) | Unsupported | Requires a local arRPC server. |
| [WebScreenShareFixes](../src/plugins/webScreenShareFixes.web) | Unsupported | Screen sharing is unavailable. |
| [WebScreenShare](../src/plugins/webScreenShare.browser) | Unsupported | Requires a full browser or an extension. |
| [WhoReacted](../src/plugins/whoReacted) | Untested | Needs Android verification of live Webpack patch. |
| [XSOverlay](../src/plugins/xsOverlay) | Unsupported | Requires the desktop VR overlay service. |
| [iLoveSpam](../src/plugins/iLoveSpam) | Untested | Needs Android verification of live Webpack patch. |
| [oneko](../src/plugins/oneko) | Untested | Needs Android verification of network and CSP. |
| [petpet](../src/plugins/petpet) | Untested | Needs Android verification of plugin behavior in a live session. |
