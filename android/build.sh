#!/bin/bash
# Makes the phone's app with nothing but Android's own tools. GitHub runs this (.github/workflows/android.yml), because it has them.
# It isn't signed here: your laptop does that with a key of its own (online/sign.mjs).
set -euo pipefail
cd "$(dirname "$0")"
PLATFORM="$ANDROID_HOME/platforms/android-35/android.jar"
TOOLS="$(ls -d "$ANDROID_HOME"/build-tools/3[5-9].* | sort -V | tail -1)"
OUT="$(mktemp -d)"
"$TOOLS/aapt2" compile --dir res -o "$OUT/res.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest AndroidManifest.xml --java "$OUT/gen" -o "$OUT/app.apk" "$OUT/res.zip"
mkdir "$OUT/classes"
javac -nowarn -source 17 -target 17 -classpath "$PLATFORM" -d "$OUT/classes" $(find src "$OUT/gen" -name '*.java')
"$TOOLS/d8" --release --min-api 34 --lib "$PLATFORM" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -qj -X app.apk classes.dex)
"$TOOLS/zipalign" -f -p 4 "$OUT/app.apk" "${1:-../online/phone/app.apk}"
