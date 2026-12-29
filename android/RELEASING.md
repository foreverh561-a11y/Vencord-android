# Vencord Android releases

[Android APK](../.github/workflows/android.yml) builds on pushes and pull requests targeting `android-port`. The updater reads stable [GitHub Releases](https://github.com/foreverh561-a11y/Vencord-android/releases).

## One-time signing migration (build 9)

The original build 6 signing certificate SHA-256 was `9b5f3a6c2ace8327c0cf65f7e5aaff76fe38a0856b62517053033825b637652f`. Recovery of its private key was unsuccessful in the accessible environment. Android cannot update that installation with an unrelated key. Do not weaken the installer checks. If the original private key is recovered, keep using it instead and configure its fingerprint.

Otherwise, generate a permanent release key on a trusted computer with persistent storage, create an encrypted offline backup, and verify that the backup can be opened before uploading secrets. Export Vencord settings/QuickCSS and keep build 6 installed until the new APK is published and verified. A new signer requires uninstalling build 6, installing build 9 manually, signing in again and importing the saved settings. App-local data not included in the export will be lost. Subsequent releases must retain the same new signing key.

### Key setup

Use a unique strong password and store it in a password manager. Example on a trusted Linux/macOS computer with Java and authenticated GitHub CLI:

```sh
umask 077
KEYSTORE_PATH="$HOME/vencord-signing/vencord-release.p12"
mkdir -p "$(dirname "$KEYSTORE_PATH")"
chmod 700 "$(dirname "$KEYSTORE_PATH")"
# Generate only once; never overwrite an existing keystore.
test ! -e "$KEYSTORE_PATH" && keytool -genkeypair -storetype PKCS12 \
  -keystore "$KEYSTORE_PATH" -alias vencord-release \
  -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Vencord Android Release"
```

If the key already exists, verify it instead of generating another. Make and test your encrypted offline backup now. The PKCS12 key and store password are the same. Never commit the keystore or expose it in logs, chat, artifacts or release assets.

Set the four Actions repository **secrets** plus one non-secret repository **variable**:

| Name | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 encoding of the permanent keystore |
| `ANDROID_KEY_ALIAS` | Key alias (e.g. vencord-release) |
| `ANDROID_STORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_PASSWORD` | Private key password |
| `ANDROID_SIGNER_SHA256` (variable) | Lowercase 64-digit SHA-256 of the DER public signing certificate |

```sh
repo=foreverh561-a11y/Vencord-android
# keytool prompts for the password; the DER certificate is public.
cert=$(mktemp)
if keytool -exportcert -keystore "$KEYSTORE_PATH" -alias vencord-release -file "$cert"; then
  fingerprint=$(openssl dgst -sha256 "$cert" | awk '{print $NF}')
  printf 'Public signing fingerprint: %s\n' "$fingerprint"
else
  rm -f "$cert"
  exit 1
fi
rm -f "$cert"
# Keep the fingerprint unchanged for every future release.
gh variable set ANDROID_SIGNER_SHA256 --body "$fingerprint" -R "$repo"
base64 < "$KEYSTORE_PATH" | tr -d '\r\n' | gh secret set ANDROID_KEYSTORE_BASE64 -R "$repo"
gh secret set ANDROID_KEY_ALIAS -R "$repo"
gh secret set ANDROID_STORE_PASSWORD -R "$repo"
gh secret set ANDROID_KEY_PASSWORD -R "$repo"
gh secret list -R "$repo"
gh variable get ANDROID_SIGNER_SHA256 -R "$repo"
```

The last two commands expose only names/metadata and a public certificate hash, not secret values. Restrict administrator access and never change the signing variable to work around an unexpected signature mismatch.

## Publish a release

1. Complete validation on the pull request. Update [Android release highlights](../scripts/release/android.md) when requesting a release on `android-port`. The release-notes change on a push to that branch triggers publication; a manual dispatch with publish enabled also works if exposed by the default branch.
2. Version allocation is monotonic: first migration release at least 9, then one greater than the largest existing numeric Android tag. Existing tags are preserved. Gradle property `-PandroidVersionCode=N` reproduces a given build number locally.
3. Upstream, Android renderer, Kotlin, lint, APK integrity, offline Chromium, and separate emulator upgrade checks must pass. CI debug APKs are not release APKs.
4. An isolated read-only runner signs the tested APK, checks the configured public certificate fingerprint and renderer bytes. Missing secrets, an invalid fingerprint or a mismatch fails the release.
5. A separate write-enabled runner verifies signature, package, version, alignment and exact source revision; then uploads the APK, SHA-256 checksum and source ZIP to a draft, verifies every asset, and marks the release latest. Pull requests cannot publish.

The updater continues to compare candidate and installed signing certificates, package names, version codes and checksums. No signature bypass is introduced. After the one-time migration, updates use the normal in-app download and Android install confirmation.

## Historical release

Build 6 used an already signed public APK, verified against the original signer and tested renderer. Its historical tag and assets remain unchanged.
