# Vencord Android

This branch packages Vencord 1.15.22 (Android build 2) and the original plugin manager in a standalone Android app. It opens Discord Web at `https://discord.com/app` in the system WebView. Discord's native Android app uses React Native and Metro. This build leaves that app untouched and does not port Webpack patches to Metro.

## Try it on an HONOR MagicPad 3

The single APK runs on ARM64. It contains DEX bytecode and web assets with no CPU-specific native libraries. It needs Android 9 or newer, internet access and an enabled Chromium 120+ WebView provider with document-start scripts and web messaging. Root, Google Play Services and a separate Discord installation are unnecessary.

1. Install the test APK from a trusted source using the tablet's package installer. If the installer requests permission, allow APK installation for that source only. The package name is `dev.vencord.android`.
2. Open **Vencord Android** in landscape. **Vencord loaded** means the renderer and Settings plugin started. **Vencord · Webpack connected** means the Webpack hook also detected the client when the page finished loading. Use **Reload** after a connection error or a change that requires restart.
3. Sign in only through Discord's own page. Client modifications can violate Discord's terms and carry account risk. Never send credentials, session data or tokens in a bug report.
4. After Discord connects, tap **Plugins** in the Android toolbar, or open **User Settings → Vencord**. Enable **CharacterCounter**, type a draft and reload to check persistence. Try **QuickCSS** with `:root { --font-primary: monospace; }`, save and then clear it. The original **Themes** and **Backup & Restore** tabs support file selection. The Android export dialog offers the JSON for copying.
5. Check [plugin compatibility](PLUGINS.md) for all 29 exclusions and limits of the 159 bundled definitions, which include core and API plugins. Registration alone does not guarantee that each plugin works on the current Discord build.

Test APKs use the builder's Android debug key with app and WebView debugging disabled. Different machines or fresh CI runners can produce different signing keys. Android rejects an in-place upgrade with a different key. Export your Vencord settings before uninstalling because uninstalling clears app data. Keep backups private.

## Build and verify

Use Node 24, the pnpm version in the root package manifest, JDK 21 and the Android SDK with platform 35 and build tools 35.0.0. Set `ANDROID_HOME` to the SDK directory. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm test:ts
pnpm test:android
(cd android && ./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug)
pnpm test:android:browser
APK=android/app/build/outputs/apk/debug/app-debug.apk
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose "$APK"
unzip -p "$APK" assets/vencord.js | cmp - dist/android/vencord.js
```

When using the source ZIP without Git metadata, set `VENCORD_HASH=source` and `VENCORD_REMOTE=foreverh561-a11y/Vencord-android` in the environment before running standalone pnpm tests. Gradle supplies these defaults for an extracted source archive. Set `CHROME_PATH` if Chromium or Chrome is outside the standard Linux paths. The browser check uses an offline fixture, simulated host replies and a Webpack module whose settings layout is patched by the original plugin. It needs no account. To run the upstream desktop and web regression suite use `pnpm test`.

[Android APK](../.github/workflows/android.yml) builds on pushes and pull requests targeting `android-port`. Each successful run uploads the APK, SHA-256 checksum and corresponding GPL-3.0-or-later source archive. Gradle regenerates the renderer with `scripts/build/buildAndroid.mjs --dev` before packaging. The original license is bundled in `assets/LICENSE`.

## Runtime and remaining integration work

- AndroidX WebKit installs the renderer before page scripts. Only the top frame on the exact HTTPS Discord origin can invoke the native bridge. The settings snapshot is refreshed for subsequent documents. QuickCSS and Vencord settings each have a 1 MiB UTF-8 limit in private preferences. Themes and plugin DataStore entries use WebView IndexedDB.
- Discord manages its own WebView session. The app has no custom sign-in form, token reader, cookie export, request logger, shell bridge or arbitrary file API. The bridge supports two preference keys and user-confirmed HTTPS destinations. Cloud sync and automatic updates are disabled.
- File selection uses the system document picker. Camera and microphone requests need a trusted Discord origin, confirmation and Android runtime permissions. Android WebView media codecs, Bluetooth routing, background calls, file uploads, clipboard behavior, sign-in challenges and touch interaction still need verification on the MagicPad.
- There is no background push service, screen sharing, native download manager, or desktop IPC. External themes and some plugin services can be limited by Discord's content security policy. Webpack and UI changes on Discord's servers may break individual patches.

## Android build 2

Install the APK signed with your original build key over the existing package. Keep the app installed and retain its storage. The CI artifact uses a temporary runner key for tests. An APK with a different certificate cannot update your installed copy.

- Enable **VoiceMessages** and reload if prompted. Tap the microphone in the chat bar, then **Start recording**. Grant microphone access to Discord and Android. Stop and play the preview, cancel to discard, or send it to the original chat.
- For generic attachments, Android 13+ offers **Photos and videos** and **Files**. Selected content URIs go to the same Discord attachment flow. DocumentsUI is the fallback on older devices.
- Resize the window with a draft open. In narrow windows, use the menu button to show the channel sidebar. A stationary press on supported Vencord controls requests hover information. Mouse, keyboard and ordinary tap actions remain available.
- A bundled subset of Noto Sans Math covers 1,034 mathematical letters and symbols including ℬ and 𝓑. The subset is distributed under the [SIL Open Font License](fonts/OFL.txt). Other glyphs continue to depend on Discord and system fonts.
