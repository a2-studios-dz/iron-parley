# Iron Parley 1.4.4 - The roster stays where you park the cursor

## The fix

- **Hover no longer pages the Warband Draft roster.** Root cause: a
  `useEffect` in `src/screens/WarbandDraft.tsx` mapped the focused champion's
  index in `CHAMPION_DEFS` onto `rosterPage`, but the visible roster is a
  different, sorted list (unlocked first, then star and name). Hovering a card
  set the focus, the effect jumped the page, the newly mounted card under the
  stationary cursor fired `mouseEnter`, and the roster paged again by itself -
  up to three page flips in one hover, with the detail panel fading through
  opacity 0.
- **Explicit paging only.** The prev/next arrows, the mouse wheel (throttled)
  and Left/Right arrow keys move the roster. Hover only highlights and
  previews the detail.
- **No ghost cards, no blank dossier.** The roster row swaps as one quick fade
  instead of `AnimatePresence mode="popLayout"` exit ghosts, and the dossier
  portrait and info are no longer keyed remounts, so the detail panel stays
  populated through every hover and page change.

## Measured

Real viewport emulation (Edge CDP `Emulation.setDeviceMetricsOverride`,
1440x900), parking the cursor for 10 seconds:

| Probe | Before | After |
| --- | --- | --- |
| Second-last card | 3 auto page flips (1/4 -> 4/4), 6 low-opacity detail samples | 0 flips, 1/4, 0 low-opacity samples |
| Right edge of last card | 2 auto page flips, 5 low-opacity detail samples | 0 flips, 1/4, 0 low-opacity samples |

Also verified after the fix: next/prev arrow clicks, mouse wheel up/down,
ArrowRight/ArrowLeft, and clearing a squad slot then deploying a roster card.
The backend, Render and the Neon database were not touched.

Full evidence: `.proof/hover-shots/` (screenshots and `*-trace.json`).

## Download

| Platform | File |
| --- | --- |
| Windows 10/11 x64 | `IronParley-1.4.4.exe` (portable) |
| Android 8.0+ | `IronParley-1.4.4.apk` (sideload, signed release) |
| Any | `SHA256SUMS.txt` |

Verify with `certutil -hashfile IronParley-1.4.4.exe SHA256` on Windows.
