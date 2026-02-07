#!/bin/bash
set -e

# ============================================================
# Manual APK Build Script for Morse Master
# ============================================================

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$PROJECT_DIR/app"
SRC_DIR="$APP_DIR/src/main"
MANIFEST="$SRC_DIR/AndroidManifest.xml"
JAVA_SRC="$SRC_DIR/java"
RES_DIR="$SRC_DIR/res"
ASSETS_DIR="$SRC_DIR/assets"

# Android SDK paths
ANDROID_SDK="${ANDROID_HOME:-/usr/lib/android-sdk}"
ANDROID_JAR="$ANDROID_SDK/platforms/android-23/android.jar"
BUILD_TOOLS="$ANDROID_SDK/build-tools/29.0.3"
DX="$ANDROID_SDK/build-tools/debian/dx"
AAPT="$BUILD_TOOLS/aapt"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER_JAR="$ANDROID_SDK/build-tools/debian/apksigner.jar"

# Build output directories
BUILD_DIR="$PROJECT_DIR/build"
GEN_DIR="$BUILD_DIR/gen"
OBJ_DIR="$BUILD_DIR/obj"
BIN_DIR="$BUILD_DIR/bin"

echo "============================================"
echo " Building Morse Master APK"
echo "============================================"

# Clean
rm -rf "$BUILD_DIR"
mkdir -p "$GEN_DIR" "$OBJ_DIR" "$BIN_DIR"

# Step 1: Generate R.java from resources
echo "[1/6] Generating R.java..."
$AAPT package -f -m \
  -J "$GEN_DIR" \
  -M "$MANIFEST" \
  -S "$RES_DIR" \
  -A "$ASSETS_DIR" \
  -I "$ANDROID_JAR"
echo "  -> R.java generated"

# Step 2: Compile Java sources
echo "[2/6] Compiling Java sources..."
find "$JAVA_SRC" -name "*.java" > "$BUILD_DIR/sources.txt"
find "$GEN_DIR" -name "*.java" >> "$BUILD_DIR/sources.txt"

javac -source 1.8 -target 1.8 \
  -bootclasspath "$ANDROID_JAR" \
  -classpath "$ANDROID_JAR" \
  -d "$OBJ_DIR" \
  @"$BUILD_DIR/sources.txt" \
  2>&1
echo "  -> Compiled $(find "$OBJ_DIR" -name "*.class" | wc -l) class files"

# Step 3: Convert to DEX
echo "[3/6] Converting to DEX format..."
$DX --dex --output="$BIN_DIR/classes.dex" "$OBJ_DIR"
echo "  -> classes.dex created"

# Step 4: Package APK with resources and assets
echo "[4/6] Packaging APK..."
$AAPT package -f \
  -M "$MANIFEST" \
  -S "$RES_DIR" \
  -A "$ASSETS_DIR" \
  -I "$ANDROID_JAR" \
  -F "$BIN_DIR/morse-master-unsigned.apk"
echo "  -> Base APK created"

# Add classes.dex to APK
cd "$BIN_DIR"
# Use aapt to add the dex file
$AAPT add -f "$BIN_DIR/morse-master-unsigned.apk" classes.dex
cd "$PROJECT_DIR"
echo "  -> DEX added to APK"

# Step 5: Align APK
echo "[5/6] Aligning APK..."
$ZIPALIGN -f 4 \
  "$BIN_DIR/morse-master-unsigned.apk" \
  "$BIN_DIR/morse-master-aligned.apk"
echo "  -> APK aligned"

# Step 6: Sign APK
echo "[6/6] Signing APK..."
# Generate debug keystore if it doesn't exist
KEYSTORE="$BUILD_DIR/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias androiddebugkey \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass android \
    -keypass android \
    -dname "CN=Android Debug,O=Android,C=US" \
    2>/dev/null
fi

java -jar "$APKSIGNER_JAR" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias androiddebugkey \
  --ks-pass pass:android \
  --key-pass pass:android \
  --out "$BIN_DIR/morse-master.apk" \
  "$BIN_DIR/morse-master-aligned.apk"
echo "  -> APK signed"

# Output
APK_SIZE=$(du -sh "$BIN_DIR/morse-master.apk" | cut -f1)
echo ""
echo "============================================"
echo " BUILD SUCCESSFUL"
echo " APK: $BIN_DIR/morse-master.apk"
echo " Size: $APK_SIZE"
echo "============================================"
