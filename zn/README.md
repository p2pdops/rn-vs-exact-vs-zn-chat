# Chat

A [zero-native](https://github.com/zero-native/zero-native) app, made by `zn new`. Screens are TSX in `app/src/`.
They are drawn by Jetpack Compose on Android and SwiftUI / UIKit on iOS.

It is built on zero-native 0.1.0, in three places:

- `package.json`: `@zeronative/core`, `@zeronative/ui` and `@zeronative/cli` (the `zn` command) from npm;
- `ios/Chat.xcodeproj`: the Swift package `https://github.com/zero-native/zero-native.git` at exactly 0.1.0;
- `android/app/build.gradle.kts`: `io.github.zero-native:runtime:0.1.0` from Maven Central.

Keep them all at one version, with exact versions (no `^`): the JS, the native runtime and their plugins only work
together at the same one. `zn build` (`bun run app:js`) stops with a message when they differ.

## Set up

You need [Bun](https://bun.sh) 1.3 or newer. Then here:

```bash
bun install
```

## iOS (simulator)

You need a Mac with Xcode 26. Start a simulator (`open -a Simulator`), then:

```bash
bun run ios
```

It builds the JS, builds the app, installs it on the booted simulator and starts it with its console attached. The
first build takes about a minute.
The first build downloads zero-native's Swift package from GitHub, and Hermes from zero-native's GitHub Release.
`bun run ios --link chat://app/about?from=link` opens the second screen by its link.

The iOS host is a plain Xcode project on zero-native's Swift package: you can also open `ios/Chat.xcodeproj` in
Xcode, after `bun run app:js:ios`, and press Run. Its build phase "Copy the JS bundle" puts `ios/bundle` into the app.

## Android

You need Android Studio (its JDK and the Android SDK) and a phone or emulator on adb. Then:

```bash
bun run android
```

It builds the JS into `android/app/src/main/assets` and installs the debug build. You can also open `android/` in
Android Studio, after `bun run app:js`. `bun run dev` (live reload to the debug build) is
not tried on Android from an app made by `zn new` yet.

## Live reload

`bun run dev` builds the JS on every save and sends it to the app's Debug build. The simulator's Debug build finds it
by itself (127.0.0.1).

A real iPhone reaches the Mac over Wi-Fi:

1. Install the Debug build on the iPhone (same Wi-Fi as the Mac; a guest network that keeps devices apart won't work).
2. On the Mac: `bun run dev --lan`. It advertises itself with Bonjour and prints the Mac's address.
3. Open the app and allow Local Network access when iOS asks. The console says `phone connected: ...`.

The phone only takes a `zn dev` for its own app (by its bundle name), and prefers the Mac it was built on when
several are on the network.

Only Debug builds have the Local Network keys (NSLocalNetworkUsageDescription, NSBonjourServices `_zn-dev._tcp`);
the build phase "zn dev keys (Debug)" adds them, so App Store builds never ask.
Without Bonjour, name the Mac yourself: `ZN_DEV_HOST=<address>` in the Xcode scheme's environment, or a
`ZN_DEV_HOST` build setting on the app target.

## Layout

```
app/src/main.ts      the JS entry: starts the app with its routes
app/src/routes.ts    the screens and their paths ("/" is the first one)
app/src/*.tsx        the screens
app/assets/          the app's images, for `asset:images/x.png` (make the folder when you need it)
android/             the Android host: settings.gradle.kts, app/ (the runtime from Maven Central)
ios/                 the iOS host: Chat.xcodeproj (on zero-native's Swift package), App/
tools/ios.ts         build and run on the simulator
```

`--name` in the `app:js` scripts is the bundle's app name. Keep it the same as your OTA app name.

## Next

- Plugins (camera, location, ...): [the plugins guide](https://github.com/zero-native/zero-native/blob/v0.1.0/docs/guides/plugins.md).
  An official plugin goes in three places, at the same version:
  - `bun add --exact @zeronative/<name>@0.1.0`;
  - `implementation("io.github.zero-native:plugin-<name>:0.1.0")` in `android/app/build.gradle.kts`;
  - in Xcode, the plugin's `ZnPlugin<Name>` product of the zero-native package on the app target. Firebase and Lottie
    are packages of their own, added at the same exact version: `https://github.com/zero-native/zero-native-firebase`
    and `https://github.com/zero-native/zero-native-lottie`.

  Then register it in `MainApplication.kt` and `ios/App/AppDelegate.swift` (with `import ZnPlugin<Name>`).
- OTA updates: [the OTA guide](https://github.com/zero-native/zero-native/blob/v0.1.0/docs/guides/ota-updates.md).
  They are off until the host calls `ZnOta.configure`.
- [Getting started](https://github.com/zero-native/zero-native/blob/v0.1.0/docs/guides/getting-started.md),
  [core concepts](https://github.com/zero-native/zero-native/blob/v0.1.0/docs/guides/core-concepts.md) and
  [components](https://github.com/zero-native/zero-native/blob/v0.1.0/docs/guides/components.md).
