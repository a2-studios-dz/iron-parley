# Q23 — phone-landscape touch targets

Measured in the real rendered page at exactly **800×360 CSS px** with Edge
`--remote-debugging-port` + `Emulation.setDeviceMetricsOverride`
(`mobile: true`, `deviceScaleFactor: 2`, landscape orientation). The 1344×756
stage is scaled to `0.4762`, so 96 stage px ≈ 45.7 screen px.

`width`/`height` below are the part of each control **inside the viewport**
(ancestor clipping is accounted for), not just the untrimmed bounding box.
A control passes only when both axes are ≥ 44 px.

| Control | Width (px) | Height (px) | Pass |
| --- | ---: | ---: | :---: |
| PLAY (campaign seal) | 135.2 | 52.4 | ✅ |
| Draft tile | 65.7 | 45.7 | ✅ |
| Compendium tile | 65.7 | 45.7 | ✅ |
| Duel tile | 65.7 | 45.7 | ✅ |
| War Ledger icon | 45.7 | 45.7 | ✅ |
| Field Manual icon | 45.7 | 45.7 | ✅ |
| Fullscreen icon | 45.7 | 45.7 | ✅ |
| Chapter card (Campaign) | 150.5 | 45.7 | ✅ |
| Draft Back | 45.7 | 45.7 | ✅ |
| Draft Share/export | 45.7 | 45.7 | ✅ |
| Draft focus action (Unlock · 80 gems) | 59.3 | 45.7 | ✅ |
| Enter Battle | 59.3 | 45.7 | ✅ |

At 800×360 the chapter card measured is the first card in the chapter ledger
(the harness asked for the first `aside button.tap-primary`).

## Fixes

- **Menu header icons** (`War Ledger`, `Field Manual`, `Fullscreen`): the three
  22×22 stage buttons stay on desktop, but in phone landscape they are replaced
  by a centered quick-action bar with real `96×96` stage buttons
  (`45.7×45.7` screen). No pseudo-element tricks.
- **Draft Back / Share**: `.tap-ghost` gives the draft header actions a real
  `min-width/min-height: 96px`. The header is shifted down 11 stage px so the
  buttons are fully on-screen; the slot row and roster follow by the same
  amount so nothing overlaps.
- **Dossier action / Enter Battle**: the 150px ribbon could not hold two stacked
  96px actions, so at phone landscape they are laid out two-up
  (`order` + `width: calc(50% - 4px)`), with the status line below and the hint
  hidden. Both are now fully inside the ribbon instead of being clipped.

## Evidence

- `q23-menu-800x360.png` — full main menu
- `q23-currency-800x360-crop.png` / `-2x.png` — top-right pills, seeded profile
  `brass: 1234`, `gems: 567` (legible at native scale)
- `q23-draft-800x360.png` — draft header + dossier actions
- `q23-menu-rtl-800x360.png` — Arabic RTL regression
- `q23-desktop-1344x756-menu.png`, `q23-desktop-1344x756-draft.png` — desktop
  regression (quick-action bar is `display: none`; ledger icons stay 22×22)
- `q23-measure.json` — raw measurements
- `measure.mjs` — reproducible CDP harness

## Verification

- `npx tsc --noEmit` → 0
- `npm test -- --run` → 12 files, 93 tests passed
- `npm run server:test` → 8 files, 52 tests passed
- `npm run build` → success
- `npm run dist:win` → `release/IronParley-1.0.0.exe` (120.54 MB)
- Backend `http://127.0.0.1:8791/health` → `{"ok":true,...}`
- LAN preview `http://127.0.0.1:4173/` → 200
