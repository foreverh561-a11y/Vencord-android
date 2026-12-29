# Android plugin compatibility

This APK runs the upstream Vencord plugin manager against Discord Web in Android System WebView. The build selects stock plugins from `src/plugins`, including `_api`, `_core` and compatible `.web` entries. Local `src/userplugins` are omitted from the APK. Bundled plugins still need testing against the current Discord client on the MagicPad.

Open **User Settings → Vencord → Plugins**. Search for an excluded name to see the reason when no installed plugin matches. The original plugin controls, settings and restart behavior apply. As a basic test, enable **CharacterCounter**, revisit a chat and type a draft. Check that the count changes and that the setting survives restarting the app.

## Android compatibility in the plugin manager

Open the plugin type filter to see partially tested, input-limited, unverified or unavailable plugins. Cards and details identify the evidence or limitation. No plugin is certified fully compatible without device verification. Android adapted identifies plugins with Android-specific controls or integration, not a certification of full compatibility. Filter by Android: touch adapted to find them. Tap passive indicators for information, long press supported actions, tap outside or scroll to dismiss. QuickReply adds a touch-accessible reply/edit menu when enabled. ImageZoom supports touch magnification and two-finger lens zoom inside the opened image viewer. Existing mouse and keyboard controls remain available. PlatformIndicators, TypingIndicator and ShowTimeoutDuration include explicit tap-to-read information controls; UserVoiceShow supports hold-to-inspect, ShowConnections displays names, and CopyFileContents provides labeled copy actions. Live device verification is still required. Search is not auto-focused on Android to avoid opening the keyboard unexpectedly.

## Limits of bundled plugins

- **VoiceMessages** uses the web recorder. It needs permission to access the microphone and a WebView with Opus recording support.
- **WebKeybinds**, **NoF1**, and other mouse or keyboard shortcuts may need an external keyboard or pointing device. Android may consume some shortcuts.
- **ShowConnections** uses ordinary profile links. Only HTTPS destinations can open externally.
- Clipboard operations depend on WebView and a user gesture. File uploads use Android's system picker. Native export uses the Android save picker with a 4 MiB limit.
- Notifications normally appear inside Vencord. Open User Settings → Vencord → Android → Android notifications to opt into native alerts while backgrounded. The app does not supply background push notifications. Discord's content security policy can also block plugins that fetch remote resources.
- Plugin settings use Vencord's settings store. Plugins using Vencord's DataStore keep additional data in WebView storage.

## Excluded plugins

The following list is checked against plugin discovery by `node --test scripts/build/androidPlugins.test.mjs` from the repository root. The test also checks that excluded plugin modules cannot enter the renderer through another plugin's imports.

| Plugin | Android limitation |
| --- | --- |
| AlwaysTrust | The Android build keeps Discord's link and download warnings. |
| AutoDNDWhilePlaying | Requires Electron or Vesktop. |
| BetterSessions | The Android build skips device session tracking. |
| BetterYouTubeEmbeds | Requires Electron or Vesktop. |
| BlockPhoenix | Requires Discord Desktop. |
| ConsoleShortcuts | WebView debugging and console helpers are disabled. |
| Decor | Requires third-party authorization and token storage. |
| DevCompanion | Developer tools are disabled in the APK. |
| DirectFileDownload | Requires Electron or Vesktop. |
| F8Break | Requires developer tools. |
| FixSpotifyEmbeds | Requires Electron or Vesktop. |
| MusicRichPresence | The APK omits scrobbler API keys, native helpers and CSP overrides. |
| NoDevtoolsWarning | The Android build keeps Discord's developer tools protections. |
| NoSystemBadge | Requires Discord Desktop. |
| OpenInApp | The Android bridge accepts only HTTPS links. |
| PictureInPicture | The app has no picture-in-picture integration. |
| ReviewDB | Requires third-party authorization and token storage. |
| ShikiCodeblocks | Requires Electron or Vesktop. |
| SpotifyControls | Requires access to the linked Spotify account token. |
| StreamerModeOnStream | Screen sharing is unavailable. |
| Translate | Provider keys and session settings are excluded from this APK. |
| VcNarrator | WebView does not provide the required speech synthesis API. |
| VesktopPatches | Requires Vesktop. |
| WebContextMenus | Requires clipboard and download actions unavailable in WebView. |
| WebPWA | Requires a full browser or an extension. |
| WebRichPresence (arRPC) | Requires a local arRPC server. |
| WebScreenShare | Requires a full browser or an extension. |
| WebScreenShareFixes | Screen sharing is unavailable. |
| XSOverlay | Requires the desktop VR overlay service. |
