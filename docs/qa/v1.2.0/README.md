# v1.2.0 fullscreen-stage proof

Reproducible evidence for the 1.2.0 "stage is the viewport" change.

## Stage fill (`screenshots.mjs`)

`node docs/qa/v1.2.0/screenshots.mjs` (needs the production build on
`http://127.0.0.1:4173` and Edge installed).

Drives Edge over CDP with `Emulation.setDeviceMetricsOverride` because
Chromium clamps `--window-size` below ~492px. It seeds a profile, dismisses the
Field Tutorial through its Skip button, and captures menu and battle at
2400×1080, 915×412 and 800×360. `measurements.json` records, per shot:

- the stage bounding box (must equal `x=0 y=0 w=vw h=vh`),
- `oldLetterboxPresent` (must be `false`; the `.stage-letterbox` container is gone),
- colour statistics for the outer 3px of each edge (`exactBlackShare` must be 0).

Result (all PASS):

| Viewport | Stage rect | Fills viewport | Old letterbox | Black edge pixels |
| --- | --- | :---: | :---: | :---: |
| 2400×1080 | 0,0 2400×1080 | yes | no | 0% |
| 915×412 | 0,0 914.99×412 | yes | no | 0% |
| 800×360 | 0,0 800×360 | yes | no | 0% |

The 914.99 width is sub-pixel rounding of `412 / 756`; it is within 0.01px of
the viewport.

Screenshots: `menu-*.png` and `battle-*.png` in this directory.

## Public PvP (`public-pvp-proof.ts`)

`npx tsx docs/qa/v1.2.0/public-pvp-proof.ts wss://iron-parley-server.onrender.com/ws`

Two independent human WebSocket clients (distinct keys, no bot seat), private
room `F94SW`, both drafts exactly 19★, six strikes (three each way). Every
client preview equalled the HP the server removed and both clients agreed on
state after each strike. Output: `public-pvp-proof.json`.
