# The same chat app in zero-native, measured on Android

This fork adds a fourth version of the chat app, written with [zero-native](https://github.com/zero-native/zero-native)
(TSX screens drawn by Jetpack Compose on Android and SwiftUI on iOS, Hermes for the logic, no React at runtime), and
measures it next to the React Native version on a mid-range Android phone. Both apps are release builds.

## The zero-native app (`zn/`)
- Made with `bunx @zeronative/cli@0.1.0 new`, on the published 0.1.0 packages.
- Same screen, data and constants as `rn/`:
  - `zn/app/src/chat.ts` is `rn/src/chat.ts` unchanged: the same window of rows (200 at launch, pages of 200,
    at most 600), so an incoming message never touches the whole history.
  - `ChatScreen.tsx` follows `rn/App.tsx`, and `Row.tsx` follows `rn/src/Row.tsx`: the same images (photos, tails,
    ticks, play button, waveforms), sizes and colours.
  - Icons are the SVGs of the Nitro UI version. The RN version uses SF Symbols, which are iOS-only.
- The list is `<List inverted>`, which wants the newest row first, so the window is reversed before it is shown.
  Paging both ways runs from `onEndReached` and `onScroll`.
- The `-bench` launch modes of `rn/App.tsx` are iOS-only and were not ported.

## How to build
- zero-native: `cd zn && bun install && bun run app:js`, then `cd android && ./gradlew :app:assembleRelease`.
- React Native: `cd rn && bun install && bunx expo prebuild -p android`, then
  `cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a`.
  On Windows, set `cmake.dir` to CMake 4.x in `android/local.properties`: the default CMake 3.22 comes with a ninja
  that fails on paths longer than 260 characters (Reanimated, safe-area-context).
- Each app's default release setup: R8 on for zero-native, off for Expo.

## Results
One mid-range Android phone (Android 14, 720×1600). Release builds of both apps, measured in the same sitting with
the scripts in `bench/android/` (raw data in `bench/android/results/`).

| Measure | React Native | zero-native | Sample |
|---|---|---|---|
| APK size (arm64) | 34.7 MB | **16.9 MB** | both carry the same 10.7 MB of photos and waveforms |
| JS in the APK | 3.79 MB | **1.11 MB** | both include the 10,000 rows |
| Start from no process, first frame² | 268 ms | **203 ms** | median of 10 |
| Start from no process, chat screen shown¹ | 583 ms | **412 ms** | median of 10 |
| Start from no process, messages shown¹ | 656 ms | **457 ms** | median of 10 (RN 604–777, zn 426–489) |
| During the start | dark splash, then an empty chat, then the messages | white splash, then the messages fade in | — |
| Warm start (Home, then back)² | 52 ms | 52 ms | median of 20 |
| Idle CPU (60 s, 1 message/s) | 31.0% of one core | **10.5%** | 1 run per app |
| Idle memory (PSS), start → 60 s later | 114.5 → 125.5 MB | **69.1 → 85.4 MB** | 1 run per app |
| Robot flings to reach message 1 | 157 flings (204 s) | **25 flings (32 s)** | 1 run per app, same fling |
| Frame time over 20 flings, p50 / p90 / p95 / p99 | **9 / 14–15 / 17 / 22–23 ms** | 9 / 18 / 26–28 / 48–53 ms | 2 runs per app |
| Janky frames over 20 flings³ | **1.1–1.5%** | 3.0–3.4% | 2 runs per app |

1. Read from a screen recording, from the frame where the launch animation starts. "Chat screen shown": the
   wallpaper colour covers half of what it covers at the end. "Messages shown": the bubble colours reach 90% too.
   Each time is the first frame after which that stays true; one recorded frame is about 11–17 ms.
2. `am start -W`, TotalTime.
3. `dumpsys gfxinfo`.

### What the numbers say
- **Launch, size, memory, idle CPU:** zero-native leads on all four. Its messages show about 200 ms sooner, its APK
  is half the size, it uses about 45 MB less memory, and its idle CPU is a third of React Native's.
- **Going back through the history:** zero-native travels about 6 times further per fling, and reaches message 1
  in 25 flings against 157.
- **Smoothness:** the median frame is the same (9 ms), but zero-native's slowest frames are worse (p99 about 50 ms
  against 22 ms). In the same 20 flings it goes through about 6 times more rows and photos, and it reaches the top
  of the history, where Android's stretch effect at the edge costs about 22 ms of GPU per frame on this phone.
- **Both use a lot of CPU at rest** for a chat (31% and 10.5%; about 3% on the iPhone in the main README), and both
  grow in memory at rest.

### Limits
- One phone; cold start and idle rest on single runs or 10 runs, not on reboots: "from no process" means the app
  was ended with `am stop-app`, with its files still cached.
- On Android the RN version shows two small differences from its iPhone look, kept as they are: its SF Symbol icons
  don't draw, and its transparent time placeholder is drawn in grey, so each time shows twice.
- No hand-scroll video, no hitch traces, no iOS numbers for the zero-native version.

## Running the measurements
With one Android phone on adb, both release APKs installed, and `ffmpeg` and Python with `numpy` and `Pillow`:

```sh
python bench/android/bench.py size
python bench/android/bench.py cold 10     # start from no process, with screen recordings
python bench/android/bench.py warm 20     # Home, then back
python bench/android/bench.py idle 60     # CPU and memory at rest
python bench/android/bench.py scroll 20   # robot flings, frame times
python bench/android/reach_top.py         # flings until message 1
```
