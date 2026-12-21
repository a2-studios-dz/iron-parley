# Iron Parley 1.0.9 - release notes

The first packaged release of the full game for Windows and Android.

## Downloads
- `IronParley-1.0.9.exe` - Windows 10/11 x64, portable (no installer).
- `IronParley-1.0.9.apk` - Android 8.0+, landscape, sideload.
- `SHA256SUMS.txt` - checksums for both.

## In this release
- **Full 5v5 tactical combat** - 39 champions, Direct Clash, Cross-Strike with
  Flank Cover, Exposed/Winded, Opening Parley, graves.
- **The Salt Road campaign** - 5 chapters × 9 stages with lore, bosses and
  first-clear rewards, plus **Salt Road Run**.
- **Private-room PvP by code** - create a room, share the five-letter code,
  join, draft, battle on an authoritative server. Casual queue and ranked
  ladder included; no account required.
- **Configurable backend address** - the public server
  `https://iron-parley-server.onrender.com` is the default; override it at
  build time with `VITE_BACKEND_URL` or at runtime in
  **Settings > Duelling Server**. Offline PvE ignores it entirely.
- **Cold-start honest** - the backend runs on a free Render instance that
  sleeps when idle: the first connect can take ~50 s, later ones are fast.
  Until a managed database is attached, online accounts, cloud saves and
  ranked history are unavailable (private-room PvP still works).
- **Offline-first** - every PvE mode works with no server; cloud save and PvP
  degrade silently with a short timeout.
- **Android app** - Capacitor shell, landscape-locked, `com.ironparley.game`,
  versionName `1.0.9`, versionCode `10009`, signed with the project's local
  release key.
- **Polish from the QA rounds** - portrait rotate prompt, RTL Arabic interface,
  text scaling, reduced motion, battle speed, sound mixer, save export/import.

## Known limitations
- The Windows exe is not code-signed with a commercial certificate, so
  SmartScreen shows "unknown publisher". Choose **More info > Run anyway**.
- The APK is signed for sideloading, not uploaded to Google Play. Android may
  ask to allow installs from unknown apps, and Play Protect may ask for
  confirmation.
- Online play needs the backend (`https://iron-parley-server.onrender.com`).
  The free instance sleeps when idle, so the first connect can take ~50 s.
  Without a managed database, online accounts, cloud saves and ranked history
  are unavailable; private-room PvP still works (see `docs/DEPLOY.md`).
- Match state lives in server memory: a server restart ends a match in progress
  (history already written stays in the database).

## Verification
`npx tsc --noEmit` clean, 12 web test files / 94 tests, 8 server test files /
52 tests, production build, Windows packaging and Android release APK all
passed. Details and checksums: `docs/qa/launch/README.md`.

---

## Publishing v1.0.9 (public downloads)

The repository must be **public** so friends can download the installers from Releases. The secrets scan is clean; no keystore, `.env`, database or token is tracked.

```powershell
# one-time, after `gh auth login`
gh repo create iron-parley --public --source . --push

# tag and publish both installers plus checksums
git tag v1.0.9
git push origin v1.0.9
gh release create v1.0.9 release/IronParley-1.0.9.exe release/IronParley-1.0.9.apk SHA256SUMS.txt --title "Iron Parley 1.0.9" --notes-file docs/launch/release-notes-1.0.9.md
```

Players then download `IronParley-1.0.9.exe` (desktop) or `IronParley-1.0.9.apk` (Android sideload) from the Releases page.