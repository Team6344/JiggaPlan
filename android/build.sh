#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' android/AndroidManifest.xml)
package=$(sed -n 's/.*package="\([^"]*\)".*/\1/p' android/AndroidManifest.xml)
[[ "$version" == "$(node -p 'require("./package.json").version')" && "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && "$package" == "org.team6344.jiggaplan" ]] || { echo "Production version/package mismatch"; exit 1; }
: "${ANDROID_JAR:?Set Android platform 36 android.jar}"
: "${BUILD_TOOLS:?Set Android build tools 36.0.0}"
: "${PLAN_KEYSTORE:?Set private PKCS12 signing key path}"
: "${PLAN_KEYSTORE_PASS:?Provide signing password privately}"
export PLAN_KEYSTORE_PASS
work=$(mktemp -d);trap 'rm -rf "$work"' EXIT
mkdir -p "$work/classes" "$work/dex" "$work/assets/www" android/output
cp -a web/. "$work/assets/www/";cp LICENSE "$work/assets/www/license.txt";cp NOTICE.md "$work/assets/www/notice.txt"
"$BUILD_TOOLS/aapt2" compile --dir android/res -o "$work/res.zip"
"$BUILD_TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml -A "$work/assets" -o "$work/unsigned.apk" "$work/res.zip"
find android/src -name '*.java' > "$work/source.txt"
if command -v javac >/dev/null; then javac -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$work/classes" @"$work/source.txt"
else : "${ECJ_JAR:?Install JDK or set ECJ_JAR}"; java -jar "$ECJ_JAR" -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$work/classes" @"$work/source.txt";fi
(cd "$work/classes" && zip -qr "$work/classes.jar" .)
"$BUILD_TOOLS/d8" --min-api 28 --lib "$ANDROID_JAR" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/unsigned.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"
output="android/output/JiggaPlan-$version.apk"
"$BUILD_TOOLS/apksigner" sign --v2-signing-enabled true --v3-signing-enabled true --ks "$PLAN_KEYSTORE" --ks-key-alias jiggaplan --ks-pass env:PLAN_KEYSTORE_PASS --key-pass env:PLAN_KEYSTORE_PASS --out "$output" "$work/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$output"
