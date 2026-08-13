#!/bin/bash

# Skript për të build-uar APK-në përmes Capacitor
# Kërkon: Node.js, npm, Java 17, Android SDK

set -e

echo "🚀 Fillim i build-it të APK-së"

# 0. Sigurohu që local.properties (rruga e Android SDK) ekziston
if [ ! -f android/local.properties ] && [ -n "$ANDROID_HOME" ]; then
    echo "🔧 Krijimi i android/local.properties..."
    echo "sdk.dir=$ANDROID_HOME" > android/local.properties
fi

# 1. Build-i i app-it Angular
echo "📦 Build-imi i app-it Angular..."
npm run build

# 2. Sinkronizimi me Capacitor
echo "🔄 Sinkronizimi me Capacitor..."
npx cap sync android

# 3. Build-i i APK-së përmes Gradle
echo "🤖 Build-imi i APK-së..."
cd android
chmod +x gradlew
./gradlew assembleDebug

# 4. Kopjimi i APK-së në root
cd ..
APK_PATH="android/app/build/outputs/apk/debug/app-debug.apk"
if [ -f "$APK_PATH" ]; then
    echo "✅ APK u build-ua me sukses: $APK_PATH"
    cp "$APK_PATH" ./MUSIC-GU-Player-debug.apk
    echo "📁 APK u kopjua në: ./MUSIC-GU-Player-debug.apk"
else
    echo "❌ APK nuk u gjet në: $APK_PATH"
    exit 1
fi

echo "🎉 Build-i i APK-së u përfundua me sukses!"
