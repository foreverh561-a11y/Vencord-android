# Vencord Android port

Target: ARM64 Android tablet, HONOR MagicPad 3, without root or Google Play Services.

Preserve upstream GPL-3.0-or-later source and attribution. Native Discord uses React Native rather than the desktop web runtime; the existing Webpack patches cannot be assumed to work against its Metro modules.

## Runtime boundaries

- `src/VencordNative.ts`: Electron IPC, filesystem, updater and native helpers. Replace with an Android-specific capability adapter; do not expose arbitrary filesystem or shell access to JavaScript.
- `browser/Vencord.ts`: existing non-Electron entry point, useful as a reference and optional web-runtime test harness, not a native Discord port.
- `scripts/build/buildWeb.mjs`: builds upstream browser bundles; preserve as regression baseline.
- Native module discovery, React Native UI integration and plugin patches require separate implementation and tests against a specific Discord version.

## Milestones

1. Establish reproducible upstream build and plugin inventory.
2. Implement Android capability interface with explicit unsupported features.
3. Prototype native runtime integration on a user-provided test installation; no credential collection or custom login screen.
4. Port settings and plugins individually with compatibility tests.
5. Build a signed test APK and verify on ARM64 tablet.

No APK or native runtime integration exists yet. Do not label browser-only plugins as native-compatible without testing.
