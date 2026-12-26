#!/bin/sh
# Builds seed.apk without Gradle: sh scripts/android/watch-app/build.sh OUT_DIR
set -e
here=$(cd "$(dirname "$0")" && pwd)
out=$1
tools=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)
jar=$(ls "$ANDROID_HOME"/platforms/android-3[4-9]*/android.jar | sort -V | tail -1)
rm -rf "$out" && mkdir -p "$out/classes"
"$tools/aapt2" link -o "$out/base.apk" -I "$jar" --manifest "$here/AndroidManifest.xml"
javac -source 11 -target 11 -nowarn -classpath "$jar" -d "$out/classes" "$here/Seed.java"
"$tools/d8" --min-api 34 --lib "$jar" --output "$out" $(find "$out/classes" -name '*.class')
(cd "$out" && zip -qj base.apk classes.dex)
"$tools/zipalign" -f 4 "$out/base.apk" "$out/seed.apk"
[ -f "$out/key" ] || keytool -genkeypair -keystore "$out/key" -storepass android -alias seed -keyalg RSA -validity 30 -dname CN=seed
"$tools/apksigner" sign --ks "$out/key" --ks-pass pass:android --ks-key-alias seed "$out/seed.apk"
