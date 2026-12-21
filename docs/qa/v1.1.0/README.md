# v1.1.0 fullscreen proof

Reproducible harnesses for the 1.1.0 fullscreen fix.

## Web stage fill (`screenshots.mjs`)

`node docs/qa/v1.1.0/screenshots.mjs`

Drives Edge over CDP with `Emulation.setDeviceMetricsOverride` (Chromium clamps
`--window-size` below ~492px, so window sizing cannot prove these viewports).
The script reuses an Edge on `:9222` or launches a fresh headless one, seeds a
first-run profile, dismisses the Field Tutorial through its Skip button, and
captures menu / campaign / draft / battle at 915×412, 800×360 and 2400×1080.
It writes `measurements.json` and the 12 PNGs to `docs/screenshots/v1.1.0/`.

Measured (contained 16:9 stage inside each viewport):

| Viewport | Stage rect | Scale | Side bands | Backdrop painted | Black band pixels |
| --- | --- | ---: | --- | :---: | :---: |
| 915×412 | x=91.28 y=0 732.44×412 | 0.5450 | 91.28 left / 91.28 right | yes | 0% |
| 800×360 | x=80 y=0 640×360 | 0.4762 | 80 left / 80 right | yes | 0% |
| 2400×1080 | x=240 y=0 1920×1080 | 1.4286 | 240 left / 240 right | yes | 0% |

- Simulated cutout (`--safe-left: 44px`, `--safe-top: 24px`): stage moved to
  x=134.61, y=24, 689.77×388, fully inside the safe area - **PASS**.
- Portrait 360×800: rotate prompt still present - **PASS**.

## Public PvP (`public-pvp-proof.ts`)

`npx tsx docs/qa/v1.1.0/public-pvp-proof.ts wss://iron-parley-server.onrender.com/ws`

Two independent human WebSocket clients (distinct player keys, no bot seat),
private room `53ZDU`, both drafts exactly 19★, then six strikes (three each
way). Every strike's `computeAttackPreview()` damage equalled the HP the
authoritative server removed, and both clients saw identical state after each
strike. Output: `public-pvp-proof.json`.

| # | Actor | Attacker → target | Preview | Applied |
| --- | --- | --- | ---: | ---: |
| 1 | Host (p1) | Solvane, Eclipse Bell c4 → Salt-King's Effigy c4 | 7 | 7 |
| 2 | Guest (p2) | Vael Ash-Taxer c1 → Khorvath, Chain-Binder c1 | 9 | 9 |
| 3 | Host (p1) | Khorvath, Chain-Binder c1 → Vael Ash-Taxer c1 | 7 | 7 |
| 4 | Guest (p2) | Pitch-Slinger c0 → Ash-Road Watchman c0 | 6 | 6 |
| 5 | Host (p1) | Ossuary Hound c3 → Pitch-Slinger c0 | 7 | 7 |
| 6 | Guest (p2) | Ossuary Hound c3 → Ossuary Hound c3 | 8 | 8 |

## Desktop (`electron-smoke.mjs`)

`release\IronParley-1.1.0.exe --remote-debugging-port=9444`, then
`node docs/qa/v1.1.0/electron-smoke.mjs`: title
`Iron Parley — Tactical Card War`, URL `http://127.0.0.1:47913/`, 1440×810
viewport, 1440×810 stage (exact 16:9) and the command ledger present -
**menu reached**. Screenshot: `docs/screenshots/v1.1.0/desktop-electron-menu.png`.
