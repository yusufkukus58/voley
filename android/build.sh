#!/usr/bin/env bash
# Makes the Android app from the web game, with the tools Android Studio installed (no downloads):
#   bash android/build.sh            test app: everything open (src/config/testMode.js)
#   bash android/build.sh normal     the real game
# Result: telefon/BlobVolley-deneme.apk or telefon/BlobVolley.apk. It is signed with this computer's
# debug key: fine for trying it on a phone, not for the Play Store.
set -euo pipefail
cd "$(dirname "$0")/.."
MODE=${1:-deneme}
SDK="$LOCALAPPDATA/Android/Sdk"
BT="$SDK/build-tools/36.0.0"
JAR="$SDK/platforms/android-36/android.jar"
export JAVA_HOME="C:/Program Files/Android/Android Studio/jbr"
JB="$JAVA_HOME/bin"
OUT=android/out
rm -rf "$OUT"
mkdir -p "$OUT/classes" "$OUT/assets" telefon

if [ "$MODE" = normal ]; then VITE=production; NAME=BlobVolley; else VITE=deneme; NAME=BlobVolley-deneme; fi
VITE_ANDROID=1 npx vite build --mode "$VITE" --outDir "$OUT/assets/www" --emptyOutDir
rm -f "$OUT/assets/www/sw.js" # the files are already in the app
rm -rf "$OUT/assets/www/textures/hd" # larger backgrounds, only for computers

"$BT/aapt2" compile --dir android/app/res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/app.apk" -I "$JAR" --manifest android/app/AndroidManifest.xml \
  --min-sdk-version 28 --target-sdk-version 35 --version-code 5 --version-name 0.5 "$OUT/res.zip"
"$JB/javac" -nowarn -source 11 -target 11 -classpath "$JAR" -d "$OUT/classes" android/app/java/com/blobvolley/game/*.java
"$JB/java" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --min-api 28 --lib "$JAR" --output "$OUT" "$OUT"/classes/com/blobvolley/game/*.class
# The game's files go in with jar: on Windows aapt2 -A writes their folders with "\", Android cannot open those.
(cd "$OUT" && "$JB/jar" uf app.apk classes.dex assets)
# Store models directly so AssetManager can stream them without ZIP inflation.
(cd "$OUT" && "$JB/jar" u0f app.apk assets/www/models)
"$BT/zipalign" -f -p 4 "$OUT/app.apk" "$OUT/aligned.apk"
"$JB/java" -jar "$BT/lib/apksigner.jar" sign --ks "$USERPROFILE/.android/debug.keystore" --ks-pass pass:android --out "telefon/$NAME.apk" "$OUT/aligned.apk"
"$JB/java" -jar "$BT/lib/apksigner.jar" verify "telefon/$NAME.apk" && rm -rf "$OUT" "telefon/$NAME.apk.idsig"
ls -la "telefon/$NAME.apk"
