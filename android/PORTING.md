# Vencord Android

This branch packages Vencord 1.15.22 (Android build 6) and the original plugin manager in a standalone Android app. It opens Discord Web at `https://discord.com/app` in the system WebView. Discord's native Android app uses React Native and Metro. This build leaves that app untouched and does not port Webpack patches to Metro.

## Try it on an HONOR MagicPad 3

The single APK runs on ARM64. It contains DEX bytecode and web assets with no CPU-specific native libraries. It needs Android 9 or newer, internet access and an enabled Chromium 120+ WebView provider with document-start scripts and web messaging. Root, Google Play Services and a separate Discord installation are unnecessary.

1. Install the test APK from a trusted source using the tablet's package installer. If the installer requests permission, allow APK installation for that source only. The package name is `dev.vencord.android`.
2. Open **Vencord Android** in landscape. **Vencord loaded** means the renderer and Settings plugin started. **Vencord · Webpack connected** means the Webpack hook also detected the client when the page finished loading. Use **Reload** after a connection error or a change that requires restart.
3. Sign in only through Discord's own page. Client modifications can violate Discord's terms and carry account risk. Never send credentials, session data or tokens in a bug report.
4. After Discord connects, tap **Plugins** in the Android toolbar, or open **User Settings → Vencord**. Enable **CharacterCounter**, type a draft and reload to check persistence. Try **QuickCSS** with `:root { --font-primary: monospace; }`, save and then clear it. The original **Themes** and **Backup & Restore** tabs support file selection. The Android export dialog offers the JSON for copying.
5. Check [plugin compatibility](PLUGINS.md) for all 28 exclusions and limits of the 160 bundled definitions, which include core and API plugins. Registration alone does not guarantee that each plugin works on the current Discord build.

Use the signed APK from [GitHub Releases](https://github.com/foreverh561-a11y/Vencord-android/releases) to update an existing installation. The CI test artifact uses a temporary key. Android rejects updates signed by another key. Keep your installed copy and its data if Android reports a conflict. The [release guide](RELEASING.md) lists the original signing fingerprint.

## Build and verify

Use Node 24, the pnpm version in the root package manifest, JDK 21 and the Android SDK with platform 35 and build tools 35.0.0. Set `ANDROID_HOME` to the SDK directory. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm test:ts
pnpm test:android
(cd android && ./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug)
pnpm test:android:browser
node scripts/testAndroidLatency.mjs
node scripts/testAndroidVoice.mjs
APK=android/app/build/outputs/apk/debug/app-debug.apk
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose "$APK"
unzip -p "$APK" assets/vencord.js | cmp - dist/android/vencord.js
```

When using the source ZIP without Git metadata, set `VENCORD_HASH=source` and `VENCORD_REMOTE=foreverh561-a11y/Vencord-android` in the environment before running standalone pnpm tests. Gradle supplies these defaults for an extracted source archive. Set `CHROME_PATH` if Chromium or Chrome is outside the standard Linux paths. The browser check uses an offline fixture, simulated host replies and a Webpack module whose settings layout is patched by the original plugin. It needs no account. To run the upstream desktop and web regression suite use `pnpm test`.

[Android APK](../.github/workflows/android.yml) builds on pushes and pull requests targeting `android-port`. Each successful run uploads the APK, SHA-256 checksum and corresponding GPL-3.0-or-later source archive. Gradle regenerates the renderer with `scripts/build/buildAndroid.mjs --dev` before packaging. The original license is bundled in `assets/LICENSE`.

## Runtime and remaining integration work

- AndroidX WebKit installs the renderer before page scripts. Only the top frame on the exact HTTPS Discord origin can invoke the native bridge. The settings snapshot is refreshed for subsequent documents. QuickCSS and Vencord settings each have a 1 MiB UTF-8 limit in private preferences. Themes and plugin DataStore entries use WebView IndexedDB.
- Discord manages its own WebView session. The app has no custom sign-in form, token reader, cookie export, request logger, shell bridge or arbitrary file API. The bridge supports two preference keys, confirmed HTTPS destinations, clipboard writes, picker exports and optional notifications. Cloud sync and the desktop updater are disabled. Android manages its own updates independently of the Discord page.
- File selection uses the system document picker. Camera and microphone requests need a trusted Discord origin, confirmation and Android runtime permissions. Android WebView media codecs, Bluetooth routing, background calls, file uploads, clipboard behavior, sign-in challenges and touch interaction still need verification on the MagicPad.
- There is no background push service, screen sharing, general download manager or desktop IPC. External themes and some plugin services can be limited by Discord's content security policy. Webpack and UI changes on Discord's servers may break individual patches.

## Android build 3

- The app checks the public repository for stable releases at startup. Use the download arrow next to **Plugins** to check manually. **Remind Me Later** silences automatic prompts for this build for 24 hours. Manual checks remain available. Update requests run in Android, outside the WebView, without Discord credentials.
- Choose **Download and Install**. The app checks size, SHA-256, package name, newer version code and the installed signing identity. If prompted, allow installation from Vencord Android in Android Settings. Review the package installer prompt. A failed or interrupted transfer can be retried. A verified cached APK is checked again before reuse.
- Tap **☰** in a compact window. Scroll the server rail and the channel or DM list separately. Tap a channel to return to the conversation. Back, Escape, the close button and tapping the backdrop also dismiss the drawer. Widen the window to restore the desktop columns.
- With **MessageLatency** enabled, tap its icon beside a username and tap again or outside to dismiss. **Show Millis** controls the existing plugin formatter. Mouse hover remains available.

- Enable **VoiceMessages** and reload if prompted. Tap the microphone in the chat bar to open the inline recorder. Grant microphone access to Discord and Android. Stop and play the preview, cancel to discard, or send it to the original chat.
- For generic attachments, Android 13+ offers **Photos and videos** and **Files**. Selected content URIs go to the same Discord attachment flow. DocumentsUI is the fallback on older devices.
- Resize the window with a draft open. In narrow windows, use the menu button to show the channel sidebar. A stationary press on supported Vencord controls requests hover information. Mouse, keyboard and ordinary tap actions remain available.
- A bundled subset of Noto Sans Math covers 1,034 mathematical letters and symbols including ℬ and 𝓑. The subset is distributed under the [SIL Open Font License](fonts/OFL.txt). Other glyphs continue to depend on Discord and system fonts.

## Android build 5

The [plugin audit](AUDIT.md) lists each stock module. The toolbar logo opens native settings independently of Discord. Background alerts are opt-in, limited to simple Vencord notifications while the WebView is alive. There is no clipboard read bridge. Saving requires a user-selected Android document. No general filesystem access is granted.

Build 4 changed browser identification before login, on both early and normal connections. It also intercepted performance marks and briefly replaced JSON serialization. The reported login failure coincided with these changes. The specific server rejection or client failure was not established. Build 5 removes both hooks and uses stock browser behavior even if the previous connection failed. Discord controls client status. There is no verified WebView mobile presence option, so the experiment is off with no unsafe enable switch.

## Plugin settings and presence investigation after build 5

The signed build 5 renderer reproduced the missing SearchableSelect error in the Plugins tab against Discord Web bundle `web.620ac19e7fa507e5.js`. None of the loaded module factories contained the legacy wrapper signature. In Android's development-mode renderer, the unresolved component throws when the tag filter renders. The filter boundary then loses both controls. This can occur without any saved plugin preferences.

The Android adapter uses Discord's available combo box with the original tag and single-choice values. If the combo box cannot be located, a standard select keeps the choices accessible with reduced search functionality. Other Vencord targets keep their original lookup.

An offline Chromium test loaded cached public login assets and opened the exported Plugins tab directly. In the patched renderer, selecting Chat by touch and Utility by keyboard reduced 152 cards to 33 and then 15. Tapping both Remove buttons restored 152. After resizing from 1440 × 940 to 600 × 480 the Voice filter returned 10 cards including VoiceMessages. These counts are specific to the tested registry. The automated browser fixture covers both selection modes and the missing-component fallback.

Build 5 and this candidate use the browser identification path from startup. Neither tries mobile identification or switches to the browser after a failed attempt. PlatformIndicators reads the current user's sessions locally. For another user it reads Discord's presence store. To test externally, check from a second account with PlatformIndicators enabled while only the tablet is online on the first account. Record only the displayed platform. Live authentication, account reconnects, a second-account observation and physical Android input remain unverified.
