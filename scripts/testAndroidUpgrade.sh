#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail

# Use only this runner's disposable test key. No release key is needed.
fixtures=app/src/androidTest/assets
mkdir -p "$fixtures"
for code in 3 4; do
    ./gradlew -PandroidVersionCode="$code" :app:assembleDebug
    cp app/build/outputs/apk/debug/app-debug.apk "$fixtures/v$code.apk"
done

size=$(stat -c %s "$fixtures/v4.apk")
digest=$(sha256sum "$fixtures/v4.apk" | cut -d' ' -f1)
echo "$digest  Vencord-Android-4.apk" > "$fixtures/checksum.txt"
cat > "$fixtures/feed.json" <<EOF
[{"tag_name":"android-v4","draft":false,"prerelease":false,"assets":[
    {"name":"Vencord-Android-4.apk","state":"uploaded","size":$size,"digest":"sha256:$digest"},
    {"name":"Vencord-Android-4.apk.sha256","state":"uploaded","size":$(stat -c %s "$fixtures/checksum.txt")}
]}]
EOF

# Re-sign the valid update with a second identity. Version and package stay the same.
export TEST_PASSWORD
TEST_PASSWORD=$(openssl rand -hex 24)
keytool -genkeypair -noprompt -alias other -keystore "$RUNNER_TEMP/other.p12" \
    -keyalg RSA -storepass:env TEST_PASSWORD -dname "CN=Other test signer"
"$ANDROID_HOME/build-tools/35.0.0/apksigner" sign --ks "$RUNNER_TEMP/other.p12" \
    --ks-pass env:TEST_PASSWORD --out "$fixtures/other-signer.apk" "$fixtures/v4.apk"
unset TEST_PASSWORD
./gradlew -PandroidVersionCode=3 :app:assembleDebugAndroidTest

export PATH="$ANDROID_HOME/platform-tools:$PATH"
adb start-server
"$ANDROID_HOME/emulator/emulator" -avd update-test -accel on -no-window -no-audio \
    -no-boot-anim -no-snapshot -gpu swiftshader -cores 2 -no-metrics > "$RUNNER_TEMP/emulator.log" 2>&1 &
emulator_pid=$!
trap 'kill "$emulator_pid" 2>/dev/null || true' EXIT
booted=0
for attempt in {1..150}; do
    if ! kill -0 "$emulator_pid" 2>/dev/null; then break; fi
    if [[ "$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then
        booted=1
        break
    fi
    sleep 2
done
if [[ "$booted" != 1 ]]; then
    tail -100 "$RUNNER_TEMP/emulator.log"
    exit 1
fi

verify_update() {
    adb shell am instrument -w -r dev.vencord.android.test/dev.vencord.android.test.UpdateInstrumentation \
        | tee "$RUNNER_TEMP/upgrade-$1.log"
    grep -F "INSTRUMENTATION_RESULT: result=validated-$1" "$RUNNER_TEMP/upgrade-$1.log"
    grep -F "INSTRUMENTATION_CODE: -1" "$RUNNER_TEMP/upgrade-$1.log"
}

adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb install "$fixtures/v3.apk"
adb shell cmd appops set dev.vencord.android REQUEST_INSTALL_PACKAGES allow
adb install -t app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
verify_update 3
adb install -r "$fixtures/v4.apk"
verify_update 4
