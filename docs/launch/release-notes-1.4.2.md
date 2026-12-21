# Iron Parley 1.4.2 - PvP duels on the campaign war table

## The fix

- **PvP now uses the campaign battle layout.** The duelling battle is the same
  full 16:9 war table: the same board geometry, HUD rows and 150x200 champion
  cards (in Stage design pixels) as a campaign engagement. On a phone it no
  longer reads as a narrow portrait list with small cards.
- **One shared implementation.** `src/components/BattleTable.tsx` owns the
  card/column geometry, the top and bottom HUD frames, the column stack,
  grave/empty markers and the warband meters. Both `BattleBoard` (campaign) and
  `BattlePhase` (PvP) render through it, so the two screens cannot drift apart.

## Nothing PvP-specific was dropped

- Chess clocks for both seats, opponent name and rank tier, exact damage
  preview on every target, emotes (buttons plus the in-table feed), Opening
  Parley, the opponent-disconnect grace banner, room-code copy, concede with a
  confirmation step, the weekly mutator, cosmetics and leaving the duel.
- Friends, invites and the private-room code flow stay in the lobby, unchanged.

## Measured

Real viewport emulation (Edge CDP `Emulation.setDeviceMetricsOverride`):

| Viewport | Campaign card | PvP card | Delta |
| --- | --- | --- | --- |
| 2400x1080 | 214.29 x 282.86 | 214.29 x 282.86 | 0.00 x 0.00 |
| 915x412 | 81.75 x 107.9 | 81.75 x 107.9 | 0.00 x 0.00 |
| 800x360 | 71.43 x 94.29 | 71.43 x 94.29 | 0.00 x 0.00 |

Board cells (column 0, player row) also match exactly (0.00px on x/y/w/h).
A live duel against the server-labelled Gilded Bot proved the client preview
(damage and HP-after) equalled the HP the authoritative server applied, and the
clocks, emotes and concede all worked in the new layout.

Full evidence: `docs/qa/v1.4.2/` (screenshots and `measurements.json`).

## Download

| Platform | File |
| --- | --- |
| Windows 10/11 x64 | `IronParley-1.4.2.exe` (portable) |
| Android 8.0+ | `IronParley-1.4.2.apk` (sideload, signed release) |
| Any | `SHA256SUMS.txt` |

Verify with `certutil -hashfile IronParley-1.4.2.exe SHA256` on Windows.
