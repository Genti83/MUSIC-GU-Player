#!/bin/bash
# Skript për Termux për të dërguar projektin në GitHub dhe për të gjeneruar APK-në

echo "=========================================="
echo "🚀 MUSIC-GU PLAYER - NGROHJA E GITHUB PËR APK"
echo "=========================================="

# Instalo paketat e nevojshme në Termux (nëse nuk janë instaluar)
echo "[1/4] Duke kontrolluar për paketat 'git' dhe 'gh'..."
pkg update -y
pkg install git gh -y

# Kontrollo nëse jemi brenda një git repo
if [ ! -d ".git" ]; then
    echo "[2/4] Po inicioj Git repository..."
    git init
    git branch -M main
else
    echo "[2/4] Git repository ekziston tashmë."
fi

# Shto të gjithë skedarët e projektit
echo "[3/4] Po shtoj skedarët për commit..."
git add .
git commit -m "Auto-commit nga Termux: Gati për APK build" || echo "Nuk ka ndryshime për të bërë commit"

# Dërgo në GitHub
echo "[4/4] Po dërgoj projektin në GitHub..."
echo "Kujdes: Nëse nuk keni lidhur GitHub në Termux, do t'ju kërkohet të logoheni."
gh auth login --web

echo "Po krijoj një repository në GitHub për ju..."
gh repo create MUSIC-GU-player --public --push --source=. --remote=origin || git push -u origin main

echo "=========================================="
echo "✅ SUKSES! Projekti u dërgua në GitHub."
echo "Tani GitHub Actions po konverton automatikisht kodin në APK!"
echo "Për të shkarkuar APK-në:"
echo "1. Shkoni në https://github.com/<username_juaj>/MUSIC-GU-player/actions"
echo "2. Klikoni tek 'Build Android APK' (workflow-i i fundit)."
echo "3. Shkarkoni skedarin 'app-debug.apk' tek seksioni i Artifacts në fund të faqes."
echo "=========================================="
