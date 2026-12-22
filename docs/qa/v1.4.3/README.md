# v1.4.3 warband proof

Captured 2026-12-22 on the production web build (`npm run build`) in a hidden
offscreen Electron window at the game's native 1344x756 stage. This is desktop
web rendering, **not** a real-phone claim; the phone APK was built but not run
on a device in this pass.

## Chosen warband (legal, non-starter, 15★)

| Slot | Champion | Stars |
| --- | --- | --- |
| I | Pitch-Slinger | 3 |
| II | Toll-Road Pikeman | 3 |
| III | Alley-Trapper | 3 |
| IV | Field Chirurgeon | 3 |
| V | Foundry-Smelter | 3 |

None of these five is in the starter warband. The profile used for the proof
had every roster champion unlocked; the warband was written to
`iron-parley-warband-v1` before the first screenshot.

## Screens

| File | What it proves | Result |
| --- | --- | --- |
| `01-draft.png` | Draft shows the picked five in slots I-V | pass |
| `02-draft-after-reload.png` | A full reload restores the same five from storage | pass |
| `03-campaign-battle.png` | Campaign "March" fields the same five (The Broken Gate) | all 5 visible |
| `04-skirmish-battle.png` | Free Skirmish fields the same five, not the starter five | all 5 visible |
| `05-run.png` | Salt Road Run starts from the same warband | all 5 visible |
| `06-pvp-lobby.png` | PvP lobby; PvP keeps its own draft | separate rule |

`manifest.json` records the slot aria-labels, the stored selection after
reload, and the champion names found in each battle. `measurements.json`
records the exact 1344x756 dimensions and byte size of every PNG.

## PvP draft rule

PvP is intentionally a separate draft (`src/screens/Pvp.tsx` `DraftPhase`): it
starts from an empty `picked` array, only offers unlocked champions, requires
exactly five and ≤19★, and the server re-validates the submitted draft
(`apps/server/test/draft.test.ts`). There is no starter fallback in that path.

## Reproduction

The capture harness is a private helper outside the repo (it seeds
localStorage and drives the built app). It does not modify game code:
`capture.cjs` was run with `npx electron` from the repository root.
