# AeroPad HID — Android Capacitor APK Packaging Guide

## 1. Prerequisites
- Node.js 20+
- Android Studio / Android SDK (minSdkVersion 28+ recommended for `BluetoothHidDevice`, compileSdk 34+)
- Physical Android 9+ device (Bluetooth HID Device profile is not supported on emulators)

## 2. Build & Generate the Capacitor Android Project
```bash
npm install
npm run build
npx cap add android
```

## 3. Apply the Native Bluetooth HID Plugin Patch Files
Copy the patch files into the generated `android/` directory:
```bash
cp android-patch/app/src/main/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
cp android-patch/app/src/main/java/com/bhaskar/aeropad/MainActivity.java android/app/src/main/java/com/bhaskar/aeropad/MainActivity.java
cp android-patch/app/src/main/java/com/bhaskar/aeropad/BluetoothHidGamepadPlugin.java android/app/src/main/java/com/bhaskar/aeropad/BluetoothHidGamepadPlugin.java
```

Verify `android/variables.gradle` sets `minSdkVersion = 28` (required by `android.bluetooth.BluetoothHidDevice`).

## 4. Sync & Build APK
```bash
npx cap sync android
cd android && ./gradlew assembleDebug
```
The debug APK is output to `android/app/build/outputs/apk/debug/app-debug.apk`.
