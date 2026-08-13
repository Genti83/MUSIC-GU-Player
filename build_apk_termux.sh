#!/bin/bash

# Skript për të build-uar APK-në në Termux
# Kërkon: Node.js, Java 17, Gradle, Git

set -e

echo "🚀 Fillim i build-it të APK-së në Termux"

# 1. Konfiguro JAVA_HOME (për Termux)
if [ -z "$JAVA_HOME" ]; then
    echo "🔧 Konfigurimi i JAVA_HOME..."
    if [ -d "$PREFIX/opt/openjdk-17" ]; then
        export JAVA_HOME="$PREFIX/opt/openjdk-17"
    else
        export JAVA_HOME="$(dirname $(dirname $(which java)))"
    fi
    export PATH="$JAVA_HOME/bin:$PATH"
    echo "✅ JAVA_HOME: $JAVA_HOME"
fi

# 1b. Sigurohu që local.properties (rruga e Android SDK) ekziston
if [ ! -f android/local.properties ] && [ -n "$ANDROID_HOME" ]; then
    echo "🔧 Krijimi i android/local.properties..."
    echo "sdk.dir=$ANDROID_HOME" > android/local.properties
fi

# 2. Instaloni dependencat (nëse mungojnë)
echo "📦 Instalimi i dependencave..."
npm install --legacy-peer-deps

# 3. Build-i i app-it Angular
echo "📦 Build-imi i app-it Angular..."
npm run build

# 4. Sinkronizimi me Capacitor
echo "🔄 Sinkronizimi me Capacitor..."
npx cap sync android

# 5. Build-i i APK-së përmes Gradle
echo "🤖 Build-imi i APK-së..."
cd android
chmod +x gradlew
./gradlew assembleDebug

# 6. Kopjimi i APK-së në storage-in e Android
echo "📁 Kopjimi i APK-së në storage..."
APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
if [ -f "$APK_PATH" ]; then
    echo "✅ APK u build-ua me sukses: $APK_PATH"
    
    # Kopjoni në storage-in e Android (nëse termux-setup-storage është bërë)
    if [ -d "$HOME/storage/shared" ]; then
        cp "$APK_PATH" "$HOME/storage/shared/MUSIC-GU-Player-debug.apk"
        echo "📁 APK u kopjua në: $HOME/storage/shared/MUSIC-GU-Player-debug.apk"
    else
        echo "⚠️  Storage-i nuk është i konfiguruar. Ekzekutoni: termux-setup-storage"
    fi
    
    # Kopjoni në root-in e projektit
    cd ..
    cp "android/$APK_PATH" ./MUSIC-GU-Player-debug.apk
    echo "📁 APK u kopjua në: ./MUSIC-GU-Player-debug.apk"
else
    echo "❌ APK nuk u gjet në: $APK_PATH"
    exit 1
fi

echo "🎉 Build-i i APK-së u përfundua me sukses!"
echo "📱 Tani mund të instalosh APK-në nga: $HOME/storage/shared/MUSIC-GU-Player-debug.apk"
