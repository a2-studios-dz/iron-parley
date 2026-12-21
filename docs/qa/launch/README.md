# Iron Parley 1.0.9 - launch evidence

Everything below was produced by real commands on this PC (Windows, PowerShell)
against the working tree at `E:\local agent ai\my realm\my game`. Nothing here
is estimated unless it says so.

## 1. Artifacts

| Artifact | Path | Bytes | Size | Version |
| --- | --- | ---: | ---: | --- |
| Windows exe | `release/IronParley-1.0.9.exe` | 126,396,998 | 120.54 MiB | 1.0.9 |
| Android APK | `release/IronParley-1.0.9.apk` | 18,911,032 | 18.03 MiB | versionName 1.0.9, versionCode 10009 |

The exe version was read from the packaged `release/win-unpacked/resources/app.asar`
`package.json` (`1.0.9`). The portable exe has no Windows version resource; the
asar is the source of truth. Smoke test: launched the exe, the window appeared
titled **"Iron Parley - Tactical Card War"**, then it was closed.

### APK facts (`aapt2 dump badging`, `aapt2 dump xmltree`, `apksigner verify`)
- package `com.ironparley.game`, `minSdkVersion 26` (Android 8.0), `targetSdkVersion 37`, `compileSdk 37`.
- `application-label: Iron Parley`.
- Activity `com.ironparley.game.MainActivity` with
  `android:screenOrientation=6` (**sensorLandscape** - landscape locked).
- Signed: `Verifies`, APK Signature Scheme **v2**, 1 signer, RSA 2048,
  DN `CN=Iron Parley, OU=Android, O=Iron Parley, L=Local, ST=Local, C=US`,
  certificate SHA-256 `6ecfd21a7fa4c50655e69ce2bb1083a8aa43277ea866756b8802883549a6e659`.
  This is a **release build signed with a locally generated keystore**, not a debug key.
- Web assets inside the APK: **105 entries** under `assets/public/` (including
  `index.html`, JS chunks, audio, cards, fonts). The APK's `assets/public/index.html`
  is byte-identical to `dist/index.html`
  (SHA-256 `ea0510b30adeda26405527f64ca657e37ac473e88ab450ec2806e65bb7c2ea22`,
  4,303 bytes), so the APK contains the exact built game.

### Keystore (deliberately outside the repo)
`C:\Users\aymen\AppData\Local\iron-parley\iron-parley-release.keystore`
(alias `ironparley`). The passwords are in
`C:\Users\aymen\AppData\Local\iron-parley\credentials.txt` and in the gitignored
`android/keystore.properties`. **Keep this keystore to ship updates** - Android
refuses an APK signed with a different key. It is not in the repository.

### Checksums (`SHA256SUMS.txt`)
```
1719affa49014d4eb777dddf10ab1bc5908ff58cbece354b1476d5f0548927d9  IronParley-1.0.9.exe
08982ecfabf48de0efefc0172507f6f8d88e660f407052609ea28a650259eb3f  IronParley-1.0.9.apk
```

### Android toolchain installed for this build
- Temurin JDK 21.0.13.1 (portable): `%LOCALAPPDATA%\Programs\jdk21\jdk-21.0.13.1+2`.
- Android SDK: `%LOCALAPPDATA%\Android\Sdk` - platforms 35, 36, 37.0; build-tools 35.0.0, 36.0.0, 37.0.0; platform-tools.
- Gradle 9.8.2 (wrapper), AGP 9.4.1, Capacitor 9.2.0.
- Not verified on a device/emulator: no Android device is attached to this PC.
  Installation is proven at the package level (signature, manifest, assets), not by running it on hardware.

## 2. Backend URL configuration

`src/api/base.ts` resolves the backend origin in this order:
1. the address saved from **Settings > Duelling Server** (localStorage key
   `iron-parley-backend-url`) - applies on the next call, no rebuild;
2. build-time `VITE_BACKEND_URL` (legacy `VITE_API_URL` still works);
3. `http://<host>:8791` only in the Vite dev server;
4. the placeholder `https://YOUR-BACKEND.onrender.com`.

All HTTP calls (`cloud.ts`, `pvpStore.ts`, `cosmeticsStore.ts`, `Pvp.tsx`,
`LiveOpsOverlay.tsx`) and the PvP WebSocket (`wsUrl()`) read this at call time.
Nothing is hardcoded to localhost/LAN in the shipped build.

**Settings UI proof** (`backend-url-proof.json`, driven in Edge over CDP):
typed `https://parley-test.example.org` -> Save -> localStorage stored it ->
reopened Settings and the value was still there -> Default cleared it. All
steps passed.

**Offline PvE proof** (`offline-pve-proof.json`, real preview build in Edge with
the backend pointed at `http://127.0.0.1:9`, where nothing listens):
- Campaign: marched into a stage, played a strike ->
  `Ash-Road Watchman clashes directly with Garrison-Sentry for 4 damage.`
- Skirmish: opened a quick battle, played a strike ->
  `Ash-Road Watchman clashes directly with Vael Ash-Taxer for 4 damage.`
- Backend calls attempted during the session: 2
  (`/cosmetics?playerKey=...`, `/profile/migrate`), **both failed**, and the
  game kept playing. Screenshots: `offline-campaign.png`, `offline-battle.png`.

## 3. Private room-code PvP end to end

`room-code-proof.ts` (run: `npx tsx docs/qa/launch/room-code-proof.ts`) with two
independent human clients against the live backend on `127.0.0.1:8791`:

1. Host sent `create-room` -> server returned room code **`Y4KPV`**, status `waiting`.
2. Guest sent `join-room` with that code -> both saw 2 human seats, **no bot**.
3. Both received `draft-start`, drafted legal 19-star warbands.
4. Both received `match-start`: Host `p1` vs Guest, Guest `p2` vs Host.
5. Four strikes through the authoritative server; each client's preview matched the HP actually removed:

| # | Actor | Attacker -> target | Preview | Applied | Match |
| --- | --- | --- | ---: | ---: | :---: |
| 1 | Host | Solvane c4 -> Salt-King's Effigy c4 | 7 | 7 | yes |
| 2 | Guest | Pitch-Slinger c0 -> Solvane c4 | 6 | 6 | yes |
| 3 | Host | Ossuary Hound c3 -> Orin Salt-Bearer c2 | 4 | 4 | yes |
| 4 | Guest | Vael Ash-Taxer c1 -> Khorvath c1 | 9 | 9 | yes |

6. Guest conceded -> both clients agreed winner `p2`, reason `concede`, 6 history events.

The UI for this flow already existed in `src/screens/Pvp.tsx` (Create Private
Room, Room Code input, Join by Code) and was not changed. Raw messages:
`room-code-proof-logs.json`.

## 4. Git and GitHub

| Check | Result |
| --- | --- |
| `git --version` | `git version 2.56.1.windows.2` |
| `gh --version` | **gh is not installed** |
| `gh auth status` | not run - no gh; **not logged in to GitHub** |
| global `user.name` / `user.email` | empty (nothing configured) |
| repository | none existed; `git init -b main` created one locally |

The first commit is made locally with a neutral identity
`Iron Parley <iron-parley@local>` (set in the local repo config only). No remote
was added, nothing was pushed. `.gitignore` keeps out `node_modules`, `dist`,
`release`, `*.exe`, `*.apk`, `.env*` (except `.env.example`), keystores,
`android/keystore.properties`, `.data`, Gradle output and synced web assets.

**Secrets scan** - scanned 169 text files in the working tree (excluding
node_modules, dist, release, .data, Gradle output and binaries) plus all 20
text files under `docs/`. Patterns: private key headers, AWS keys, GitHub
tokens, OpenAI/Stripe/Slack/Google keys, JWTs, and
`password|secret|api_key|token = "..."`. Result: **no real secrets**. The only
matches were test fixtures (`apps/server/test/auth.test.ts` passwords,
`economyIntents.test.ts` `refreshToken: 'refresh'`), documentation prose and
`apps/server/.env.example` (a template with placeholders). No `.env` file exists
in the tree.

**The one-tap step for Aymen:**
1. Install GitHub CLI: `winget install GitHub.cli`, then open a new terminal.
2. `gh auth login` -> choose GitHub.com -> HTTPS -> **Login with a web browser** (one tap in his browser).
3. From the repo: `gh repo create iron-parley --public --source . --push` (or create the repo on github.com and `git remote add origin <url>; git push -u origin main`).

## 5. Backend deploy prep (not deployed)

**Chosen host: Render free Web Service + Neon free Postgres.** The server is a
long-running Fastify process with a WebSocket hub, so it needs a persistent
Node process; Render supports WebSockets, gives a free `https://*.onrender.com`
TLS URL (`wss://` works), and reads the committed `render.yaml`. Neon keeps the
database alive across app sleeps. Fly.io/Koyeb require a card, Railway has no
free plan, and Cloudflare Workers cannot run this server unchanged.

In-repo config: `render.yaml` (service definition, health check `/health`) and
`docs/DEPLOY.md` (step by step). Environment variable **names only**:
`DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `ACCESS_TTL`, `REFRESH_TTL_DAYS`,
`BCRYPT_ROUNDS`, `ADMIN_TOKEN`, `HOST`, `PORT`, `PGLITE_DIR` (local only),
`VITE_BACKEND_URL` (web client build).

**Persistence:** with `DATABASE_URL` set, accounts, ranked profiles, matches and
the gem ledger live in Neon and survive Render restarts/sleeps. Without it the
server uses embedded PGlite on ephemeral disk and loses data on restart.
**Cold start (honest caveat):** Render free services sleep after ~15 min idle;
the first request can take 30-60 s. PvE stays playable offline meanwhile. PvP
match state is in memory, so a server restart ends a match in progress.

**Status: NOT deployed.** No public URL answers `/health` yet - that needs Aymen's Neon and Render accounts. Locally
`http://127.0.0.1:8791/health` returns
`{"ok":true,"service":"iron-parley-server","schema":2,...}`.

## 6. Regression

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | exit 0 |
| `npm test -- --run` | 12 files, **94 tests passed** |
| `npm run server:test` | 8 files, **52 tests passed** |
| `npm run build` | success (SW manifest `iron-parley-83f433c0`, 102 files) |
| `npm run dist:win` | success, `release/IronParley-1.0.9.exe` |
| `npm run android:apk` | BUILD SUCCESSFUL, signed release APK |
| LAN preview `http://127.0.0.1:4173/` | HTTP 200 |
| Backend `http://127.0.0.1:8791/health` | `{"ok":true,...}` |
| Debug browser tabs | exactly one preview tab at `http://127.0.0.1:4173/`; test scripts reused it and left it there |

## 7. Aymen-only steps, in order

1. Install GitHub CLI and log in: `winget install GitHub.cli`, new terminal,
   `gh auth login` (browser).
2. Publish the local repo: `gh repo create iron-parley --public --source . --push`.
3. Create a free Neon Postgres project at neon.com; copy the pooled
   `postgres://...sslmode=require` string.
4. Sign up at render.com, **New > Blueprint**, choose the repo (reads `render.yaml`),
   and set `DATABASE_URL` (Neon) and `CORS_ORIGIN` in the dashboard.
5. From this PC: `$env:DATABASE_URL="<neon url>"; npm run db:migrate`.
6. Open `https://iron-parley-server.onrender.com/health` and `/ready` - only then is it deployed.
7. In Iron Parley on PC and Android: **Settings > Duelling Server**, paste the
   Render URL, Save (use `https://` on Android - cleartext HTTP is blocked).
8. Install `release/IronParley-1.0.9.apk` on the phone (allow unknown sources).
9. Attach the artifacts to a GitHub Release: `IronParley-1.0.9.exe`,
   `IronParley-1.0.9.apk`, `SHA256SUMS.txt`, and the notes in
   `docs/launch/release-notes-1.0.9.md`.

## 8. Partial / unverified

- APK not run on a physical device or emulator (none available on this PC).
  Verified at package level instead (signature, manifest, embedded assets).
- No public backend URL yet, so the deployed PvP path is unproven; the same
  server code was proven locally (`room-code-proof.ts`).
- The exe is unsigned (no code-signing certificate), so SmartScreen warns.
- The GitHub repo has no remote and is not pushed - no account access here.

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