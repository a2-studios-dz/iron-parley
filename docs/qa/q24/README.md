# Q24 — two-human PvP proof, portrait touch target, desktop version

All evidence below was produced against the running stack: backend
`http://127.0.0.1:8791`, LAN preview `http://127.0.0.1:4173`.

## 1. Two-human PvP (no bot seat)

Reproduce: `npx tsx docs/qa/q24/pvp-proof.ts` (needs the backend on 8791).
Raw capture: `pvp-proof.json` (structured) and `pvp-proof-logs.json` (every
message each client sent/received). Two independent WebSocket clients with
distinct player keys (`q24-alpha-…`, `q24-beta-…`) queued ranked and were paired
into room `5P4Y9`; the two seats were `Muse Beta (p1)` and `Muse Alpha (p2)`,
`botPresent: false`. Both drafted legal 19★ warbands and the server accepted
them.

Each client independently recomputed the hover preview with the shared engine
(`computeAttackPreview`) from its own last state and compared it with the HP the
server actually removed:

| # | Actor (side) | Attacker → target | HP before → after | Applied | Preview | Match |
|---|---|---|---:|---:|:---:|
| 1 | Muse Beta (p1) | Pitch-Slinger c0 → Solvane c4 | 21 → 17 | 4 | 4 | ✅ |
| 2 | Muse Alpha (p2) | Solvane c4 → Salt-King's Effigy c4 | 23 → 16 | 7 | 7 | ✅ |
| 3 | Muse Beta (p1) | Vael Ash-Taxer c1 → Khorvath c1 | 17 → 8 | 9 | 9 | ✅ |
| 4 | Muse Alpha (p2) | Ossuary Hound c3 → Orin Salt-Bearer c2 | 16 → 12 | 4 | 4 | ✅ |
| 5 | Muse Beta (p1) | Pitch-Slinger c0 → Solvane c4 | 17 → 13 | 4 | 4 | ✅ |
| 6 | Muse Alpha (p2) | Solvane c4 → Salt-King's Effigy c4 | 16 → 9 | 7 | 7 | ✅ |
| 7 | Muse Beta (p1) | Vael Ash-Taxer c1 → Sister Hollow-Tooth c2 | 15 → 11 | 4 | 4 | ✅ |

Both clients saw byte-identical state after every strike (`both=True`).

**Bug found and fixed.** The first proof run failed on strike 3: Vael's blow
showed `preview 6` but removed `9` HP, because Vael's 3-damage mark (and the
`brand` archetype) were applied in `applyAbility` after the blow and were
missing from `computeAttackPreview`. The rider is now folded into the shared
`computeAttackDamage` (`packages/engine/src/attackMath.ts`), `applyAbility` no
longer mutates HP for it, and a regression test
(`preview equals the HP actually removed for rider abilities`) locks it. The
re-run above shows strike 3 as `9 = 9`.

**Reconnect.** At turn 7, `Muse Beta`'s socket was dropped. `Muse Alpha`
received `opponent-left` with a 60 000 ms grace. Reconnecting with the same key
resumed turn 7 with the exact same board:
`p1[Pitch-Slinger:8/8 Vael:13/13 Orin:12/16 Hound:9/9 Effigy:9/23] | p2[Watchman:14/14 Khorvath:8/17 Sister:15/15 Hound:9/9 Solvane:13/21]`.
Strike 7 then landed normally after the reconnect.

**Result.** Muse Beta conceded; winner `p2` (Muse Alpha), reason `concede`,
9 history events on both clients. Ranked deltas from the server:
Muse Alpha 1016 (+16, Bronze), Muse Beta 984 (−16, Bronze). The same match
(`5P4Y9`, id `e95a1c11-…`) is in both players' `/matches` history, and
`/matches/:id` returns the full event log.

## 2. Portrait rotate prompt

`portrait-measure.mjs` drives Edge over CDP at exactly **360×800** (mobile,
dsf 2, portrait) against the real preview page.

| Build | Locale | Button | Width × Height | ≥ 44px |
|---|---|---:|---:|:---:|
| before | en | Continue Anyway | 195 × 35.3 | ❌ |
| after | en | Continue Anyway | 203 × 44 | ✅ |
| after | ar (RTL) | المتابعة على أي حال | 131.8 × 44 | ✅ |

The fix is in `src/components/Stage.tsx`: the Continue button is now
`inline-flex min-h-[44px] items-center justify-center px-6 py-3` (plus
`touch-manipulation` and a hover state). No directional margins, so it stays
RTL-safe; `htmlDir` was `rtl` in the Arabic run and there is no horizontal
overflow. Evidence: `portrait-before-360x800-en.png`,
`portrait-after-360x800-en.png`, `portrait-after-360x800-rtl.png`, and the raw
`portrait-before.json` / `portrait-after.json`.

## 3. Desktop version

The version had never been bumped: the root `package.json` still said `1.0.0`,
and `electron-builder.yml` builds the artifact name from `${version}`, so Q23
produced `IronParley-1.0.0.exe`. It is now **1.0.9** everywhere it must match:

| File | What lives there |
| --- | --- |
| `package.json` (root) | `version: 1.0.9` — the single source electron-builder reads |
| `package-lock.json` | root and `packages[""]` versions kept in sync (npm ci checks this) |
| `electron-builder.yml` | `artifactName: IronParley-${version}.${ext}` (no literal) |
| `README.md` / `CHANGELOG.md` | documentation references to the artifact |

`apps/server/package.json` (`0.1.0`) is the server package's own version and is
not part of the desktop artifact. Rebuilt with `npm run dist:win`:

- `release/IronParley-1.0.9.exe` — **126,399,640 bytes (120.54 MiB)**
- `release/win-unpacked/resources/app.asar` → packaged `package.json` version
  `1.0.9`

The old `release/IronParley-1.0.0.exe` was left untouched.

## Verification

- `npx tsc --noEmit` → exit 0
- `npm test -- --run` → 12 files, 94 tests passed
- `npm run server:test` → 8 files, 52 tests passed
- `npm run build` → success
- `npm run dist:win` → success (`IronParley-1.0.9.exe`)
- Backend `http://127.0.0.1:8791/health` → `{"ok":true,...}`
- LAN preview `http://127.0.0.1:4173/` → 200
- Exactly one preview tab remains in the debugging browser.
