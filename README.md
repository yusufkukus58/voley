# Blob Volley

3D 1v1 beach volleyball with cute blob characters. Three.js + Vite.

- Modes: tournament, easy / medium / hard bot, 2 players on one keyboard, touch controls
- Super powers per character, power-up bubbles, coins, skins, character upgrades,
  achievements, daily gift, player levels

## Run

```
npm install
npm run dev
```

Build for the web: `npm run build` (output in `dist/`).

## Controls

Player 1: A / D move, W jump, Space smash, S super.
Player 2: arrows move / jump, Enter smash, Down super.

## Android (APK)

The Android app wraps the web build with Capacitor (`android/`). Needs JDK 21
and the Android SDK (platform 35); point `android/local.properties` at it
(`sdk.dir=/path/to/android-sdk`).

```
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`.
