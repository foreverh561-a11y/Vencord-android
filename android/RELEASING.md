# Vencord Android releases

[Android APK](../.github/workflows/android.yml) builds on pushes and pull requests targeting `android-port`. The update service uses stable GitHub Releases from [foreverh561-a11y/Vencord-android](https://github.com/foreverh561-a11y/Vencord-android/releases). Keep the Android release marked latest in this repository.

## Set up code signing

The original installations use package `dev.vencord.android`. Their single signing certificate has this SHA-256 fingerprint.

```text
9b5f3a6c2ace8327c0cf65f7e5aaff76fe38a0856b62517053033825b637652f
```

Use the existing signing key for every release. A newly generated key, another machine's default debug key or the CI test APK breaks update compatibility. Keep an encrypted offline backup. Restrict changes to the release workflow and review changes to the protected `android-port` branch.

Configure these **Actions repository secrets** under **Settings → Secrets and variables → Actions** on the original repository. Never commit the keystore or include it in release assets, issues, chat messages or build logs.

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 encoding of the original keystore |
| `ANDROID_KEY_ALIAS` | Existing key's alias |
| `ANDROID_STORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_PASSWORD` | Private key password |

An administrator with the original keystore can pipe its encoding directly into the GitHub CLI from a trusted computer. The other three commands prompt for the values without putting them in command history.

```sh
repo=foreverh561-a11y/Vencord-android
base64 < "$KEYSTORE_PATH" | tr -d '\r\n' | gh secret set ANDROID_KEYSTORE_BASE64 -R "$repo"
gh secret set ANDROID_KEY_ALIAS -R "$repo"
gh secret set ANDROID_STORE_PASSWORD -R "$repo"
gh secret set ANDROID_KEY_PASSWORD -R "$repo"
```

## Publish a release

1. Update [the Android release highlights](../scripts/release/android.md) in the push that should initiate publication. GitHub adds generated notes. A manual dispatch with `publish` enabled also works on `android-port` if GitHub exposes this workflow on the default branch.
2. Review the Android APK run. It picks the next numeric `android-vN` tag, starting at 3. For example, after `android-v3`, the next build uses `versionCode` 4. Keep released tags in place. The Gradle property `-PandroidVersionCode=N` reproduces a given build number locally.
3. The candidate build runs the upstream suite, Android renderer tests, Kotlin tests, lint, APK integrity checks and offline Chromium tests. A separate [Android upgrade job](../.github/workflows/android-install-test.yml) runs the emulator test. Both must succeed before signing. CI-only debug APKs are for testing and never enter a release.
4. A fresh runner with read-only repository access signs the unsigned release APK using Android build tools. Only the signing step receives the four secrets. No checkout, Gradle build, plugin or repository script runs in that job. Incomplete signing settings fail. With no signing settings, a warning explains why publishing was skipped.
5. A separate runner verifies the signature, signing fingerprint, package, version, alignment and source revision again. It creates a draft for the tested commit and checks the size, upload state and SHA-256 digest of all three GitHub assets before publishing. Only this job has write access. Pull requests cannot sign or publish.

For version code 3 the assets are `Vencord-Android-3.apk`, `Vencord-Android-3.apk.sha256` and `Vencord-Android-3-source.zip`. The checksum is standard `sha256sum` format and the archive comes from the exact release commit. A failed upload or verification leaves the draft unpublished. Inspect and remove any incomplete draft before retrying. Preserve the installed app if Android rejects an update.

### Local signing transition for build 4

When the four secrets are absent, version 4 alone can use an already signed APK stored as a public Git blob in this repository. The commit carries the blob ID and expected SHA-256 digest in the `Android-Signed-Blob` and `Android-Signed-SHA256` trailers. The signing job validates both values, verifies the original signing certificate and compares the bundled renderer byte for byte with its own tested build. A trailer on a build 4 retry also triggers the release path. Later releases require the signing secrets.

To avoid depending on the hash of a commit containing the APK digest, build 4 uses the first twelve hex digits of the Git tree ID for `VENCORD_HASH` and the parent commit timestamp in milliseconds for the renderer's `SOURCE_DATE_EPOCH`. The renderer uses `VENCORD_REMOTE=foreverh561-a11y/Vencord-android`. No signing material is stored in the commit or in the public blob.
