# 🎵 MUSIC-GU Player - Konvertimi në APK Android me GitHub Actions

Ky projekt është një aplikacion muzikor i avancuar (PWA) i ndërtuar me Angular, i cili është plotësisht i konfiguruar me **Capacitor** për t'u kthyer në një aplikacion Android **APK** plotësisht funksional.

---

## 🚀 Si të gjeneroni APK-në duke përdorur GitHub Actions (Hap pas Hapi)

Ju nuk keni nevojë të instaloni vegla të rënda si Android Studio në kompjuterin apo telefonin tuaj. Çdo gjë bëhet automatikisht dhe falas përmes **GitHub Actions**.

### Hapi 1: Krijoni një Repository në GitHub
1. Shkoni te [GitHub](https://github.com) dhe krijoni një repository të ri publik me emrin: `MUSIC-GU-player`.

### Hapi 2: Ekzekutoni komandat në Termux
Hapni **Termux** në telefonin tuaj dhe ekzekutoni komandat e mëposhtme me radhë:

```bash
# 1. Kalo tek direktoria ku keni shpaketuar skedarin zip të projektit
cd ~/music-gu-project

# 2. Inicializo Git
git init
git branch -M main

# 3. Lidhni projektin me repositorin tuaj në GitHub (Genti83)
git remote add origin https://github.com/Genti83/MUSIC-GU-player.git

# 4. Regjistrohuni në GitHub përmes Termux (ndiqni udhëzimet në ekran për t'u loguar)
gh auth login

# 5. Shto të gjithë skedarët për dërgim
git add .
git commit -m "Gati për APK: Konfigurimi i Capacitor dhe GitHub Actions"

# 6. Dërgo projektin në GitHub
git push -u origin main --force
```

### Hapi 3: Shkarkoni APK-në tuaj!
Sapo të bëni `git push`, GitHub do të fillojë automatikisht ndërtimin e APK-së.

1. Shkoni te faqja e repositorit tuaj në GitHub: **`https://github.com/Genti83/MUSIC-GU-player`**
2. Klikoni në tabin **Actions** në krye të faqes.
3. Do të shihni një workflow të quajtur **Build Android APK** duke u ekzekutuar.
4. Sapo të përfundojë (merr rreth 2-3 minuta), klikoni mbi të.
5. Shkoni në fund të faqes te seksioni **Artifacts** dhe shkarkoni skedarin **`app-debug.apk`**.
6. Transferojeni dhe instalojeni në telefonin tuaj Android! 🎉

---

## 🛠️ Çfarë u konfigurua në këtë projekt?

1. **Capacitor Integration (`capacitor.config.ts`)**: Konfiguruar për të paketuar automatikisht kodin e Angular dhe për të kontrolluar pamjen e aplikacionit në celular.
2. **Android Platform (`/android`)**: Dosja native e projektit Android është gati e krijuar dhe e sinkronizuar.
3. **GitHub Workflow (`.github/workflows/build-android.yml`)**: Një skenar i automatizuar i cili:
   - Shkarkon kodin.
   - Instalon Node.js dhe varësitë e NPM-së.
   - Ndërton aplikacionin Angular (`npm run build`).
   - Sinkronizon kodin e prodhuar me Capacitor (`npx cap sync android`).
   - Përdor Gradle për të ndërtuar APK-në e pastër Android (`./gradlew assembleDebug`).
   - Publikon APK-në e gatshme si një skedar shkarkimi (Artifact).
