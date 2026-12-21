# Iron Parley

A 5v5 tactical card war of matte slate, weathered iron and blood-gold. Draft a
warband under a 19-star cap, clash in five columns, and break the enemy line.

![Main menu](docs/launch/screenshots/1920-menu.png)

## What it is

- **5v5 tactical battles** on a five-column board. One attack per turn: the
  striker steps forward and becomes *Exposed* (+2 incoming damage), then pulls
  back *Winded* on its next turn. Direct Clash (same column) hits harder;
  Cross-Strike is reduced by Flank Cover from living 3★ allies beside the
  target. Whoever moves second gets a one-time Opening Parley.
- **39 champions** across three ranks (3★ Levies, 4★ Sworn, 5★ Calamities),
  each with its own sigil, art, ability and lore.
- **The Salt Road campaign** - five chapters of nine stages, chapter bosses,
  first-clear rewards and written lore.
- **Salt Road Run** - a roguelike run with escalating depth.
- **Private-room PvP** - five-letter room codes, server-validated drafts and
  authoritative battles. No account needed.
- **Offline-first** - campaign, skirmish, draft and the run never touch the
  network. Cloud save and PvP are optional and fail silently.

## Download

Grab the latest files from the **Releases** page of this repository:

| Platform | File | Notes |
| --- | --- | --- |
| Windows 10/11 x64 | `IronParley-1.4.1.exe` | Portable, no install, ~120.5 MiB |
| Android 8.0+ | `IronParley-1.4.1.apk` | Sideload, landscape-locked, signed release build |
| Any | `SHA256SUMS.txt` | Verify your download with `certutil -hashfile <file> SHA256` |

### Windows

1. Download `IronParley-1.4.1.exe`.
2. SmartScreen may warn because the build is not code-signed with a paid
   certificate: click **More info > Run anyway**.
3. Double-click to play. Nothing is installed; delete the file to remove it.

### Android (sideload)

1. Download `IronParley-1.4.1.apk` on the phone (or copy it over).
2. Allow installs from your browser/file manager:
   **Settings > Apps > Special access > Install unknown apps**.
3. Tap the APK > **Install**. Play Protect may say the developer is unknown:
   choose **Install anyway**.
4. Open **Iron Parley**. The app is landscape-locked and asks you to rotate if
   you hold the phone upright.

The APK is `com.ironparley.game`, versionName `1.4.1`, signed with the
project's local release key (not a Play Store upload).

## Playing online (private room code)

Online play uses the public Iron Parley backend, already configured in the
app: `https://iron-parley-server.onrender.com`. It is a free-tier instance, so
the first connect after idle can take about 50 seconds while it cold-starts
(later connects are fast). You can point the app at another server in
**Settings > Duelling Server**; offline PvE never touches the network.

1. On **both** devices, open **Duel** (the address is preconfigured; change it
   in **Settings > Duelling Server** only if you host your own backend, then
   press **Save**).
2. Main menu > **Duel**.
3. Pick a battlefield (the room host's choice is used).
4. **Create Private Room** - a five-letter code appears, e.g. `Y4KPV`.
5. Send that code to your opponent.
6. They type it into **Room Code** and press **Join by Code**.
7. Both players **draft** a warband (19★ cap, five champions).
8. The server starts the battle; strikes are validated server-side.

No account is needed. **Casual Match** pairs you with the next player, or with a
clearly labelled AI if nobody is waiting. If the server cannot be reached, the
lobby says so and every offline mode keeps working.

## Controls

| Input | Action |
| --- | --- |
| Click / tap a champion | Select it as the striker |
| Hover an enemy | Preview the exact damage before committing |
| Click / tap an enemy | Strike that column |
| Tab / Shift+Tab | Move focus between controls |
| Enter / Space | Activate the focused control |
| Esc | Close a dialog or cancel a selection |
| S | Skip the current battle animations |
| Touch (Android) | Same taps; landscape only |

## Screenshots

| Menu | Campaign | Draft | Battle |
| --- | --- | --- | --- |
| ![Menu](docs/qa/q17/q17-menu.png) | ![Campaign](docs/qa/q17/q17-campaign.png) | ![Draft](docs/qa/q17/q17-draft.png) | ![Battle](docs/qa/q17/q17-battle.png) |

More captures (desktop, 800px, portrait prompt) live in
[docs/qa](docs/qa) and [docs/launch/screenshots](docs/launch/screenshots).
The v1.4.0 UI proof (guest menu, account dialog, Duelling Table / Friends
signed out, signed-in menu and friends) is in [docs/qa/v1.4.0](docs/qa/v1.4.0).

## Development

Requirements: Node 20+, npm. For the Android build: JDK 21 and the Android SDK
(platform 37, build-tools 37) with `ANDROID_HOME` set.

```powershell
npm install
npm run dev          # Vite dev server
npm test             # web/engine tests
npm run server:test  # backend tests
npm run build        # type-check and build the web game into dist/
npm run dist:win     # portable Windows exe into release/
npm run android:apk  # release APK into android/app/build/outputs/apk/release/
```

The backend uses `DATABASE_URL` when set; otherwise it runs embedded PGlite in
development/tests and file-backed SQLite in production:

```powershell
$env:PORT="8791"; npm run server:dev
npm run server:test          # Postgres/PGlite dialect
npm run server:test:sqlite   # the SQLite adapter used on free Render
```

### Backend address

Resolution order (see `src/api/base.ts`): the address saved in Settings, then
the build-time `VITE_BACKEND_URL`, then the dev-server default
`http://<host>:8791`, then the public default
`https://iron-parley-server.onrender.com`.

> **Note:** without `DATABASE_URL` the free backend stores data in SQLite on
> Render's ephemeral filesystem: accounts, friends and saves work, but a
> restart or deploy can wipe them. Set `DATABASE_URL` for durable data (see
> [docs/DEPLOY.md](docs/DEPLOY.md)). Every offline mode works regardless.

## Layout

```
electron/              Electron main process (window + static server)
electron-builder.yml   Windows packaging config
android/               Capacitor Android project (landscape, signed locally)
capacitor.config.ts    Capacitor shell config
apps/server/           Fastify API + PvP hub (Postgres, SQLite or PGlite)
packages/engine/       Pure TypeScript combat rules and math
packages/content/      Champion roster and content data
packages/protocol/     Shared client/server message types
src/                   React client (screens, store, audio, i18n)
docs/                  Deploy guide, QA evidence, launch copy
```

## Documents

- [Deploying for free](docs/DEPLOY.md)
- [Privacy](docs/PRIVACY.md) and [Terms](docs/TERMS.md)
- [Changelog](CHANGELOG.md)

---

## Publishing v1.4.1 (public downloads)

The repository must be **public** so friends can download the installers from Releases. The secrets scan is clean; no keystore, `.env`, database or token is tracked.

```powershell
# one-time, after `gh auth login`
gh repo create iron-parley --public --source . --push

# tag and publish both installers plus checksums
git tag v1.4.1
git push origin v1.4.1
gh release create v1.4.1 release/IronParley-1.4.1.exe release/IronParley-1.4.1.apk SHA256SUMS.txt --title "Iron Parley 1.4.1" --notes-file docs/launch/release-notes-1.4.1.md
```

Players then download `IronParley-1.4.1.exe` (desktop) or `IronParley-1.4.1.apk` (Android sideload) from the Releases page.