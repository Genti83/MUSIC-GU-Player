# Udhëzime për Build-in e APK-së

Ky projekt është i gatshëm për të konvertuar në një **APK Android** përmes **Capacitor**. Për të build-uar APK-në, ndiqni këto hapa.

---

## **Kërkesat e Sistemit**
1. **Node.js** (v16+)
2. **npm** (v8+)
3. **Java 17** (OpenJDK 17)
4. **Android SDK** (për Gradle)
5. **Gradle** (do të instalohet automatikisht përmes Capacitor)

---

## **Hapat për Build-in e APK-së**

### 1. Instaloni Dependencat
```bash
npm install
```

### 2. Build-oni App-in Angular
```bash
npm run build
```

### 3. Sinkronizoni me Capacitor
```bash
npx cap sync android
```

### 4. Build-oni APK-në përmes Gradle
```bash
cd android
./gradlew assembleDebug
```

### 5. Gjeni APK-në
APK do të gjendet në:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## **Build-i i APK-së përmes Skriptit**
Për të build-uar APK-në automatikisht, ekzekutoni:
```bash
chmod +x build_apk.sh
./build_apk.sh
```

APK do të kopjohet në:
```
./MUSIC-GU-Player-debug.apk
```

---

## **Build-i i APK-së për Release**
Për të build-uar një APK për **release** (për Google Play Store):

1. **Gjeneroni një Keystore** (për firmosjen e APK-së):
   ```bash
   keytool -genkey -v -keystore music-gu-release.keystore -alias music-gu -keyalg RSA -keysize 2048 -validity 10000
   ```

2. **Konfigurojni `android/app/build.gradle`** për të përdorur keystore-in:
   ```gradle
   android {
       signingConfigs {
           release {
               storeFile file('music-gu-release.keystore')
               storePassword 'yourpassword'
               keyAlias 'music-gu'
               keyPassword 'yourpassword'
           }
       }
       buildTypes {
           release {
               signingConfig signingConfigs.release
               minifyEnabled true
               proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
           }
       }
   }
   ```

3. **Build-oni APK-në për Release**:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```

   APK do të gjendet në:
   ```
   android/app/build/outputs/apk/release/app-release.apk
   ```

---

## **Testimi i APK-së**
1. **Instaloni APK-në në një emulator Android** (p.sh. Android Studio Emulator).
2. **Testoni funksionalitetin**:
   - Luajini muzikë.
   - Shikoni nëse app-i punon offline.
   - Testoni notifikimet (nëse janë të konfiguruar).

---

## **Zgjidhje Problemesh**

### **1. Gabimi: `JAVA_HOME is not set`**
- **Zgjidhje**: Instaloni Java 17 dhe konfiguroni `JAVA_HOME`:
  ```bash
  sudo apt install openjdk-17-jdk
  export JAVA_HOME=/usr/lib/jvm/java-17-openjdk
  export PATH=$JAVA_HOME/bin:$PATH
  ```

### **2. Gabimi: `Gradle build failed`**
- **Zgjidhje**: Sigurohuni që Android SDK është i instaluar:
  ```bash
  sudo apt install android-sdk
  ```

### **3. Gabimi: `Capacitor sync failed`**
- **Zgjidhje**: Sigurohuni që `dist/` ekziston dhe që `webDir` në `capacitor.config.ts` është i saktë.

---

## **Përdorimi i PWABuilder (Alternative)**
Nëse nuk keni Java ose Android SDK, mund të përdorni [PWABuilder](https://www.pwabuilder.com/) për të konvertuar PWA-në në APK:
1. Ngarkoni folder-in `dist/` në PWABuilder.
2. Shkarkoni APK-në e gjeneruar.

---

## **Konfigurime Shtesë**

### **1. Ikonat e App-it**
Për të ndërruar ikonat e app-it:
- Vendosni ikona të reja në `android/app/src/main/res/mipmap-*`.
- Përdornimi i [Android Asset Studio](https://romannurik.github.io/AndroidAssetStudio/) për të gjeneruar ikona.

### **2. Emri i App-it**
Për të ndërruar emrin e app-it:
- Ndryshoni `appName` në `capacitor.config.ts`.
- Ndryshoni `android:label` në `android/app/src/main/AndroidManifest.xml`.

### **3. Permiset Android**
Për të shtuar permise (p.sh. akses në storage):
- Shtoni në `android/app/src/main/AndroidManifest.xml`:
  ```xml
  <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
  <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />
  ```

---

## **Kontributues**
- [Capacitor Documentation](https://capacitorjs.com/docs)
- [Angular PWA Guide](https://angular.io/guide/service-worker-getting-started)
- [Android Developer Guide](https://developer.android.com/studio)
