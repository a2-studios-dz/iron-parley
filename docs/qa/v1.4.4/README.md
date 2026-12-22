# v1.4.4 - Warband Draft roster hover proof

Bug: in the Warband Draft roster, parking the cursor near the right side
(especially over the second-last card) paged the roster by itself without a
click. Cards ghosted through a blank gap and the detail panel emptied
mid-transition.

## Root cause

`src/screens/WarbandDraft.tsx` had a `useEffect` that mapped the focused
champion's index in `CHAMPION_DEFS` onto `rosterPage`. The visible roster is a
different, sorted list (`unlocked` first, then star, then name), so hovering a
card set the focus, the effect jumped the page, and the newly mounted card under
the stationary cursor fired `mouseEnter` - which jumped the page again.

## Proof method

Headless Edge over CDP with real viewport emulation
(`Emulation.setDeviceMetricsOverride`, 1440x900). The pointer was parked with
`Input.dispatchMouseEvent` for 10 seconds; an in-page 16 ms recorder logged the
page indicator, the dossier champion and the dossier opacity throughout.

Run it with:

```powershell
# Edge with --remote-debugging-port=9333, then:
$env:CDP='http://127.0.0.1:9333'; $env:LABEL='after'; node docs/qa/v1.4.4/hover-proof.mjs
```

## Results (10 s parked, before -> after)

| Probe | Before | After |
| --- | --- | --- |
| Second-last card | 3 auto flips: 1/4 -> 2/4 -> 3/4 -> 4/4; details Gallows-Guard -> River-Oarsman -> Lord-Regent Kaelen; 6 low-opacity samples | 0 flips; 1/4 the whole time; detail Gallows-Guard; 0 low-opacity samples |
| Right edge of last card | 2 auto flips (to 4/4); 5 low-opacity samples | 0 flips; 1/4; 0 low-opacity samples |

After the fix: next/prev arrow clicks page 1/4 -> 2/4, wheel down/up 2/4 -> 3/4
-> 2/4, ArrowRight/ArrowLeft 2/4 -> 3/4 -> 2/4, all with the dossier populated;
clearing slot I then deploying Ash-Road Watchman gives 5 -> 4 -> 5 deployed with
"Slot I: Ash-Road Watchman" restored.

Screenshots: `before-*.png` and `after-*.png` in this folder. Raw samples:
`before-trace.json`, `after-trace.json`.
