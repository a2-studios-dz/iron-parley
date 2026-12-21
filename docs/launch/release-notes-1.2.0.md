# Iron Parley 1.2.0 - release notes

The true-fullscreen release. The fixed 16:9 stage is gone: the game now fills
the whole screen at any aspect ratio, and audio stops when you leave the app.

## Downloads
- `IronParley-1.2.0.exe` - Windows 10/11 x64, portable (no installer).
- `IronParley-1.2.0.apk` - Android 8.0+, landscape, sideload.
- `SHA256SUMS.txt` - checksums for both.

## Fixed in 1.2.0
- **No letterbox, ever** - the stage is the viewport (`100vw × 100dvh`), the art
  is painted cover to all four edges, and the design plane stretches with the
  screen while type, cards and touch targets scale with `min(vw, vh)`. A 20:9
  phone gets a wider war table instead of black side bars. UI panels are
  anchored to the edges inside `env(safe-area-inset-*)`.
- **Fullscreen button and toast removed on Android** - the APK is already
  immersive (sticky hidden system bars, short-edge cutout, landscape), so the
  web Fullscreen API is never invoked there. The web-only button appears only
  when the browser actually supports it.
- **Music stops in the background** - the AudioContext suspends and every
  audio instance pauses when the app is hidden or blurred (including Capacitor
  `appStateChange`). It resumes only if music was playing before, and mute and
  volume are respected.

## Version
- App version **1.2.0** (`package.json` is the single source).
- Android `versionName 1.2.0`, `versionCode 12000` (1.1.0 was 11000, so the
  update always wins).

## Known limitations
- The Windows exe is not code-signed with a commercial certificate, so
  SmartScreen shows "unknown publisher". Choose **More info > Run anyway**.
- The APK is signed for sideloading, not uploaded to Google Play.
- Online play needs the backend (`https://iron-parley-server.onrender.com`).
  The free instance sleeps when idle, so the first connect can take ~50 s.

Players download `IronParley-1.2.0.exe` (desktop) or `IronParley-1.2.0.apk`
(Android sideload) from this Releases page.
