# Iron Parley 1.1.0 - release notes

The fullscreen release. On phones the game now runs immersive landscape with
no black letterbox bars, and the Android shell draws edge-to-edge into the
display cutout.

## Downloads
- `IronParley-1.1.0.exe` - Windows 10/11 x64, portable (no installer).
- `IronParley-1.1.0.apk` - Android 8.0+, landscape, sideload.
- `SHA256SUMS.txt` - checksums for both.

## Fixed in 1.1.0
- **Android immersive fullscreen** - the status and navigation bars are hidden
  with sticky behaviour (a swipe reveals them transiently), the layout extends
  into the cutout on the short edges, the WebView background is the game's
  slate, and the screen stays on during play.
- **No black bars in the web stage** - on ~20:9 phones the screen backdrop is
  painted full-bleed behind the interactive 16:9 stage instead of leaving
  black bands. The stage stays contained and is centred inside the
  `env(safe-area-inset-*)` box, so no control sits under a notch or system bar.
- Desktop 1344×756 play and the portrait rotate prompt are unchanged.

## Version
- App version **1.1.0** (`package.json` is the single source).
- Android `versionName 1.1.0`, `versionCode 11000` (1.0.9 was 10009, so the
  update always wins).

## Verification
- `npx tsc --noEmit` clean.
- Web tests: 12 files, 94 tests passed.
- Server tests: 8 files, 52 tests passed.
- Production build, Windows portable packaging and the signed Android release
  APK all succeeded.
- Fullscreen proof captured at 915×412, 800×360 and 2400×1080 (menu, campaign,
  draft, battle) with real CDP viewport emulation; the 16:9 stage measured
  732.44×412, 640×360 and 1920×1080 inside those viewports with no black bands.
  A simulated 44px left / 24px top cutout moved the stage to x=134.61, y=24.
- Public PvP re-proved against `wss://iron-parley-server.onrender.com/ws` with
  two independent human clients (no bot seat), legal 19-star drafts, and six
  strikes (three each way) where every client preview equalled the HP the
  server removed. Room code: `53ZDU`.

## Known limitations
- The Windows exe is not code-signed with a commercial certificate, so
  SmartScreen shows "unknown publisher". Choose **More info > Run anyway**.
- The APK is signed for sideloading, not uploaded to Google Play.
- Online play needs the backend (`https://iron-parley-server.onrender.com`).
  The free instance sleeps when idle, so the first connect can take ~50 s.

Players download `IronParley-1.1.0.exe` (desktop) or `IronParley-1.1.0.apk`
(Android sideload) from this Releases page.
