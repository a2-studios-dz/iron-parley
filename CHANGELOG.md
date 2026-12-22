# Changelog

## 2026-12-22

### 1.4.4 - The roster stays where you park the cursor
- **Hover paging bug.** Root cause: a `useEffect` in `src/screens/WarbandDraft.tsx` mapped the focused champion's index in `CHAMPION_DEFS` onto `rosterPage`, but the visible roster is a different, sorted list (unlocked first, then star and name). Hovering a card set the focus, the effect jumped the page, the newly mounted card under the stationary cursor fired `mouseEnter`, and the roster paged again by itself - up to three page flips in a single hover, with the detail panel fading through opacity 0.
- **Hover never pages.** The focus-to-page sync is gone. Paging is explicit only: the prev/next arrows, the mouse wheel (throttled), and Left/Right arrow keys. Hover only highlights and previews the detail.
- **No ghost cards, no blank dossier.** The roster row swaps as one quick fade instead of `AnimatePresence mode="popLayout"` exit ghosts, and the dossier portrait/info are no longer keyed remounts, so the panel stays populated through every hover and page change.
- **Proof.** Edge CDP at a real 1440x900 viewport, hovering 10s over the second-last card and 10s over the right edge of the last card: before, 3 and 2 automatic page flips with 6 and 5 low-opacity detail samples; after, 0 flips, page fixed at 1/4, 0 empty-detail samples, scrollLeft 0. Arrow click, wheel, ArrowRight/ArrowLeft and clear-slot-then-deploy all still work.
- Version 1.4.4 everywhere (`package.json` is the single source); Android `versionName 1.4.4`, `versionCode 14400`.

### 1.4.3 - The warband you pick is the warband you march with
- **Campaign team bug.** Root cause: the picked warband lived only in the in-memory game store and was re-initialized from `starterTeam()` on every reload; Free Skirmish also hard-coded the starter five. `src/lib/warbandSelection.ts` is now the single source of truth: the selection is persisted (ids and columns only, stats rebuilt from the roster), validated on load and before every battle (exactly five, unlocked-only, unique columns, 19★ cap), and an illegal or locked selection opens the draft with the reason instead of silently substituting starters. Campaign, Free Skirmish and Run use it; PvP keeps its separate server-validated draft.
- **Durable accounts, prepared.** `/health` and `/ready` now report the database adapter and whether it is durable, so an ephemeral SQLite instance can never silently claim durability. Postgres TLS/pooling is configured for Neon on Render's 512 MiB free instance, and a repeatable SQLite→Postgres importer (dry-run, counts, checksums, idempotent inserts) plus `docs/DATABASE.md` cover the cutover. No backend deploy or restart was made.
- **Redeem codes.** Authenticated `POST /redeem`: keyed-hash storage only, one redemption per account enforced by a primary key inside the crediting transaction, authoritative balance returned, per-account and per-IP rate limits, audit rows without plaintext, expiry/disable support. Settings has an honest entry panel; nothing is ever granted client-side. Initial plaintext codes are generated only to a private file outside the repo, never committed.
- Version 1.4.3 everywhere (`package.json` is the single source); Android `versionName 1.4.3`, `versionCode 14300`.

### 1.4.2 - PvP duels on the same 16:9 war table as campaign battles
- **Root cause.** The PvP battle was a separate responsive panel: a 720px-wide column with five stacked rows and 84/108px cards, so on a phone it read as a portrait list instead of the campaign war table.
- **Shared layout, not a copy.** `src/components/BattleTable.tsx` now owns the board geometry (150x200 cards on the Stage column centres), the top/bottom HUD frame, the column stack, grave/empty markers and warband meters. Campaign `BattleBoard` and PvP `BattlePhase` both render through it, so card size is identical by construction.
- **All PvP features stay in the new layout.** Chess clocks, opponent info, exact damage preview, emotes (buttons and feed), Opening Parley, reconnect grace banner, room-code copy, concede with confirmation, ranked tier, mutator, cosmetics and leave. Lobby friends/invites are unchanged.
- **Measured, not eyeballed.** At 2400x1080, 915x412 and 800x360 the campaign and PvP cards measure exactly the same (214.29x282.86, 81.75x107.9, 71.43x94.29) with a 0.00px delta; the board cells match to 0.00px. A live bot duel proved the previewed damage and HP-after equal the server's applied HP change.
- Version 1.4.2 everywhere (`package.json` is the single source); Android `versionName 1.4.2`, `versionCode 14200`.

## 2026-12-21

### 1.4.1 - Reserved names are first-come, no secret
- **`limitless` and `moon` register without a secret.** The `RESERVED_CLAIM_SECRET` requirement is gone: no header, field or environment variable is needed. The first registration takes the name (the short race window is accepted).
- **Fixed identities stay.** `limitless` registers as `limitless#1` and `moon` as `moon#2`, both with all 39 champions granted server-side on registration. Once taken they are locked normally: a second registration is rejected and the owner signs in with a normal login.
- **Backend needs no extra secret.** It runs with only `OWNER_USERNAME=limitless` set, or without it. The owner rename boot migration is unchanged and idempotent.
- Version 1.4.1 everywhere (`package.json` is the single source); Android `versionName 1.4.1`, `versionCode 14100`.

### 1.4.0 - Sign in first, and a form the keyboard cannot shrink
- **Sign in / sign up comes first.** On launch the account gate opens before the menu, big and clear, with Sign up and Sign in tabs. A device that already holds a registered session goes straight to the menu. "Continue as guest" is a small secondary link, remembered only in `sessionStorage`: it survives a reload in the same tab but never bypasses the gate on a fresh launch.
- **The keyboard no longer shrinks the form.** Root cause: the account dialog lived inside the scaled 1344x756 stage, and the stage scale is `min(vw, vh) / 756`, so when the on-screen keyboard reduced the viewport height the whole form scaled down with it. The gate and dialog are now portalled to `document.body` with fixed pixel sizing: the keyboard shrinks the overlay, which scrolls, while the panel keeps its size and the focused field and submit stay reachable.
- **Android resize handling.** `windowSoftInputMode="adjustResize"` plus an IME-inset padding on the WebView (the app is edge-to-edge) and `interactive-widget=resizes-content` in the viewport meta.
- **Owner account renamed.** An idempotent boot migration renames `Aymen aouni` (`aymen-aouni#9161`) to `limitless` (`limitless#1`), keeping the exact password hash. `limitless#1` and `moon#2` are reserved identities with a server-side 39/39 grant; claiming a reserved name requires `RESERVED_CLAIM_SECRET`, so a stranger can never register it first.
- Version 1.4.0 everywhere (`package.json` is the single source); Android `versionName 1.4.0`, `versionCode 14000`.

## 2026-12-21

### 1.3.1 - Sign in / Sign up is visible on the phone
- **The account entry is now on the main menu.** A high-contrast SIGN IN / SIGN UP button sits in the top bar next to a clear Guest state, in English and French, at every window size including phone landscape (2400x1080, 915x412, 800x360). Signed in, the same bar shows the username, the public `name#1234` ID, Friends and Sign out.
- **Root cause fixed, not duplicated.** The only auth UI used to live at the bottom of Settings > Cloud Save, and the 780x690 Settings panel clips its content with no scroll on short screens, so on a phone it was unreachable. Settings now scrolls and Cloud Save is the first block in its column.
- **Duelling Table and Friends.** The lobby carries the same account entry; the Friends view's signed-out state shows SIGN IN / SIGN UP instead of a dead-end sentence, and Friends opens directly from the menu when signed in.
- **Localized.** The account dialog, cloud-save status and friends prompt have EN/FR strings; the dialog scrolls internally with 44px+ controls at every tested size.
- **Persistence caveat.** Accounts are still stored in SQLite on Render's ephemeral filesystem until `DATABASE_URL` points at durable Postgres: a deploy or restart can wipe them.
- Version 1.3.1 everywhere (`package.json` is the single source); Android `versionName 1.3.1`, `versionCode 13100`.

## 2026-12-21

### 1.3.0 - Accounts, friends and a bigger table
- **Accounts by username and password only.** No email, phone or social login. Usernames are trimmed, inner whitespace collapsed and unique case-insensitively; each account also has a public `name#1234` ID. Passwords are hashed with Node scrypt (per-user salt, timing-safe compare), sessions stay hashed at rest with an expiry, and logout revokes them. Auth and friend endpoints are rate limited.
- **Friends.** Add by username or full ID, accept/decline incoming requests, remove friends, online presence from the WebSocket heartbeat, and duel invites that are stored server-side with a five-minute TTL so they survive backgrounding.
- **Owner account.** `OWNER_USERNAME` grants that account all 39 champions on register and login, idempotently. Whoever registers the exact normalized username first gets it.
- **Private rooms survive the app going away.** A waiting room keeps its code and seat for at least five minutes; the host resumes the same room with a reconnect token even after leaving the app to send the code.
- **Arabic removed.** The locale, dictionary, RTL styles and language option are gone; a saved `ar` setting migrates to English. English and French remain.
- **Bigger cards and touch targets.** Menu warband cards roughly double, the compendium is a 7-across grid with name/HP/ATK/lock price, and the battle board uses 150x200 cards spread across the full table.
- **Duelling Table redesign.** Three large choices (Play Online, Private Room, Friends), a simple battlefield picker, always-visible connection/queue/room status, and a big Copy Code button with native share and clipboard fallback.
- **SQLite on the free Render instance.** Without `DATABASE_URL`, production now runs on file-backed `node:sqlite` instead of PGlite's ~650 MiB WASM Postgres. The Postgres path is unchanged when `DATABASE_URL` is set. Render's free filesystem is ephemeral: a restart or deploy can wipe accounts, so set `DATABASE_URL` for durable data.
- Version 1.3.0 everywhere (`package.json` is the single source); Android `versionName 1.3.0`, `versionCode 13000`.

## 2026-12-21

### 1.2.0 — True fullscreen stage and background audio pause
- **No more letterbox on phones.** The fixed 16:9 contained stage is gone. The stage is now the viewport itself (`100vw × 100dvh`), the art is painted cover to all four edges at any aspect ratio, and the design plane stretches horizontally (or vertically on screens narrower than 16:9) while UI sizing follows `min(vw, vh)`. Edge panels sit inside `env(safe-area-inset-*)`.
- **Fullscreen toast removed on Android.** The APK is already immersive, so the Fullscreen API button and the "Fullscreen is not available in this browser" toast only exist on the web when the browser supports it.
- **Audio stops in the background.** Music and effects suspend on `visibilitychange`, `blur`/`pagehide` and Capacitor `appStateChange`, and resume only if the score was playing before. Mute and volume remain respected.
- Version 1.2.0 everywhere (`package.json` is the single source); Android `versionName 1.2.0`, `versionCode 12000`. Windows portable exe and signed Android APK rebuilt.

## 2026-12-21

### 1.1.0 — Immersive fullscreen on phones
- **Android** now runs truly immersive: status and navigation bars are hidden with sticky behaviour (swipe reveals them transiently), the layout draws into the display cutout on the short edges, edge-to-edge is on, the WebView is painted in the game's slate, and the screen stays on. Landscape lock is unchanged.
- **Web stage** no longer shows black letterbox bars on ~20:9 phones: the screen backdrop is painted full-bleed (cover) behind the interactive 16:9 stage, which stays contained and is centred inside `env(safe-area-inset-*)` so no control sits under a notch or system bar. Desktop 1344×756 and the portrait rotate prompt are unchanged.
- Version 1.1.0 everywhere (`package.json` is the single source); Android `versionName 1.1.0`, `versionCode 11000` (past 1.0.9's 10009). Windows portable exe and signed Android APK rebuilt.
- Public PvP re-proved against `wss://iron-parley-server.onrender.com/ws` with two independent human clients, 19-star drafts and six strikes (three each way) where every client preview equalled the applied HP change (room `53ZDU`).

## 2026-12-21

### Q24 — PvP proof, portrait touch target, desktop version
- Two-human ranked PvP proof against the live server (no bot seat): 3+ strikes each way, every client-side preview matched the HP the server actually removed, a mid-match disconnect/reconnect resumed the exact same state, and result, rating delta and match history were recorded for both players.
- Fixed rider abilities (Vael Ash-Taxer's mark, brand) whose HP damage was applied after the blow but missing from `computeAttackPreview`, so the preview under-reported the real damage.
- The portrait rotate prompt's Continue button is now at least 44px tall (measured 203×44 at 360×800; RTL 131.8×44).
- Desktop build bumped to 1.0.9; `package.json` is the single source of the version.

### Q7 — Localization & launch
- Arabic added to the interface (RTL menus, Battle Grid stays LTR), EN/FR/AR key-integrity test.
- Two-human private-room PvP exercised across two browser origins; web upload zip built in `docs/launch`.

### Q8 — Progression & content
- Five-champion starter roster (2× 3★, 2× 4★, 1× 5★ = 19★); the other 34 champions are locked.
- Two currencies: Gold (brass, earned in play) and Gems. Locked champions show their unlock path and gem price; unlocking is direct, never randomized.
- Campaign grown from 9 to 45 stages across 5 chapters (9 each), with chapter bosses and first-clear Gold + Gem rewards. Every other stage awards a champion.
- Six battlefields (Ashen Marches, Drowned Toll, Salt Throne Hall, Cinder Ford, Ossuary Crypt, Eclipse Bell) with per-arena grading, lighting and ambient motes; stage-linked and selectable for skirmish.
- Save migration v1 → v2: existing saves keep every champion they had and receive a 300-gem grant; fresh saves start with the five starters.
- Server draft validation now also checks a submitted unlock list (advisory for guest keys) plus the 19★ cap.

### Q9 Amendment 2 — landscape phones
- Phones now run the same 16:9 Stage as desktop; the portrait-only mobile shell is retired (not routed).
- Portrait shows a rotate-device prompt in EN/FR/AR with a Continue Anyway escape.
- Type scale lifted on small landscape screens; PWA manifest orientation set to landscape.

## 2026-12-20

### Slice 1 — Menu layout & composition
- Standardized 24px margins, 74px headers and a shared bottom edge across screens.
- One primary action per screen (PLAY / MARCH / ENTER BATTLE / DONE).
- 180ms screen fades, pressed states, visible focus, modal focus traps.
- Main menu rebuilt as a command ledger with a PLAY seal and warband fan.

### Slice 2 — Icons & graphical elements
- Expanded the custom SVG set (play, oath, renown, heart, grave, clash, cross-strike, flank cover, relic, check, help, sound).
- Rarity frames read as materials: iron rivets (3★), silver filigree (4★), animated gold sheen (5★), reduced-motion safe.
- Status badges use icon + label + texture, never colour alone.
- Loading screen with seal and tips; favicon redrawn from the parley seal.

### Slice 3 — VFX
- All VFX durations routed through a pace helper; every battle effect completes within 1.2s at 1x.
- Battle Speed setting (1x / 2x / off), persisted.
- Skip control (button or S) for active effects.
- Card tilt, lethal number shake, tiny lethal screen shake, grave rise, draft deploy spring, turn banner.

### Slice 4 — SFX
- Added procedural cues: confirm, back, card deploy, guard break, turn start, relic swear, coin, lethal impact.
- Master limiter added; all cues follow the effects slider and mute.

### Slice 5 — BGM
- Context beds for menu, campaign/run and battle, plus a boss variant.
- Campaign and boss beds synthesized live (drones, bells, war drum).
- Crossfades between contexts; score ducks under impacts; victory/defeat stingers on the score bus.

### Slice 6 — Polish
- True 360px mobile interface for menu, campaign, run, draft, compendium, settings, credits, manual and battle (`src/mobile/`), with a QA override `?layout=mobile`.
- Text Size setting (Standard / Large) backed by a scalable type system.
- Card art and backgrounds converted to WebP: cards 31.93 MB → 5.87 MB, backgrounds 1.61 MB → 0.34 MB; originals kept in `art-source/`.
- Contrast pass on muted text; focus traps on desktop and mobile dialogs; aria labels and keyboard access on draft slots.
- Save export/import/reset on desktop and mobile.

### Verification
- `tsc -b` clean, 67/67 tests passing, production build succeeds.
- Portable Windows build: `release/IronParley-1.0.0.exe`.

## Q4–Q5 launch prep

### Performance
- Screens code-split: main chunk 814 KB → 569 KB (gzip 228 → 176 KB); six lazy chunks.
- Images already WebP + lazy. `dist` totals 16.79 MB.

### PWA & offline
- `manifest.webmanifest`, generated icons, service worker with build-time precache manifest.
- Fixed offline module loading: cached responses now store only `content-type`
  (no `Content-Encoding`/hop-by-hop headers), and every chunk is precached.
- Verified offline with the server stopped: shell, campaign chunk and a PvE battle load.

### Launch pack
- `docs/launch/`: store copy EN/FR, screenshot list, capsule specs, deploy checklist.
- Generated capsule/banner art, true 1920×1080 and 360×800 captures.
- Privacy and Terms rewritten as working launch text.

### Localization
- EN/FR dictionary with key-integrity test (76 web tests).
- War Dispatch sentences translate through `translateDispatch`.

### Verification
- Web 76/76, server 40/40, production build, rebuilt portable exe.


## Backend phase (B1–B3)

### B1 — Foundation
- `packages/engine` extracted as `@iron-parley/engine`, shared by client and server;
  `packages/content` (`@iron-parley/content`) and `packages/protocol` added.
- `apps/server`: Fastify API, `/health`, `/ready`, env loading, SQL migrations,
  Postgres via `pg` or embedded WASM Postgres (PGlite) when Docker is unavailable.
- `docker-compose.yml` for local Postgres; AGENTS.md updated to the new engine location.

### B2 — Accounts and cloud save
- Guest-first accounts, register/login, JWT access tokens and rotating refresh
  tokens with reuse detection (family revocation).
- Cloud-save profile with optimistic versioning (`409 version-conflict`) and
  local-save migration/merge.
- Password reset with a documented email stub (no paid email provider).
- Web client: silent guest session, sync on load, register/login/sign-out in
  Settings, fully offline-tolerant.

### B3 — Authoritative PvP
- WebSocket hub: private room codes, casual queue, clearly labeled bots,
  server-validated 19★ drafts, authoritative strikes through the shared engine,
  chess clocks, concede, 60s reconnect grace with full resync, rematch,
  replay history and dispatch events.
- Playable client: Duelling Table lobby, draft, battle board and results.
- Two-client scripted WS test covers room create/join, draft, strikes with exact
  damage, illegal action rejection, reconnect, concede and rematch.

### B4 — Ranked & integrity
- Elo rating with rank tiers, rank floors, peak, season stub and leaderboard.
- Ranked queue over WebSocket; bot matches are always unranked and labeled.
- Reports and blocks (blocks affect matchmaking and room joins).
- Fixed emotes only: 3s cooldown, 8 per match, auto-mute setting, no open chat.
- Socket flood guard; ranked rating updates pushed per seat at match end.

### B5 — Live ops & shop scaffolding
- Weekly mutator (applied to casual PvP stat lines only; ranked stays standard).
- Server-tracked weekly contracts with claim-once rewards.
- Cosmetic inventory, equip slots, entitlements, War Ledger (non-expiring).
- Shop catalog with a payment-provider abstraction. Checkout returns
  `501 payments-not-configured`; no fake purchases.
- Nothing in the shop grants champions, packs, stars or combat power.

### B6 — Hardening
- 100 simulated WebSocket matches: 100 completed, 0 failures, 300 strikes,
  avg 26ms, p95 37ms, max 41ms.
- Helmet security headers with a CSP, CORS from configuration.
- `/metrics` JSON (uptime, memory, PvP rooms/queue/clients).
- Backup runbook, free-tier deploy guide, privacy and terms placeholders.

