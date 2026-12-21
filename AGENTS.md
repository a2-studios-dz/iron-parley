# Game Rules Engine Project Rules

## Combat logic (absolute)
- Keep **all** combat logic in pure TypeScript inside `packages/engine/src/` (the shared `@iron-parley/engine` package). `src/engine/` only holds compatibility re-exports for the web client.
- **No React imports** anywhere under `packages/engine/src/` or `src/engine/`.
- Use the **exact same math helper** for hover attack previews and actual attacks so previews never lie. `computeAttackPreview()` and `resolveAttack()` share the damage/cover math; the server validates with the same package.
- Never use emojis or glossy mobile-RPG styles. Use matte dark slate, weathered iron, tarnished brass, blood-gold, and custom inline SVG weapon sigils.
- Always run `npx tsc --noEmit`, `npm test -- --run` and `npm run build` after web changes. Backend changes also run `npm run verify:backend`.

## Game rules (5v5 tactical card war)
- Both sides deploy 5 champions in columns 0–4. Max 19 total stars per side.
- Stars: 3★ Levies, 4★ Sworn, 5★ Calamities.
- 1 attack per turn. Attacker steps forward and becomes EXPOSED (+2 incoming damage).
- On their next turn they pull back and become WINDED (cannot attack that turn, preventing 5★ spam).
- If only 1 champion is left alive on a side, clear Winded so there is never a soft-lock.
- Direct Clash (same column): +1 damage and ignores Flank Cover.
- Cross-Strike (any other column): -1 damage per living 3★ ally adjacent to target (Flank Cover, max -2).
- Dead champions leave a Grave in their column.
- Whoever goes second gets a one-time Opening Parley before attacking: swap 2 allies' columns OR grant Guarded (halves next hit) to 1 ally.

## Champions (src/data/champions.ts)
The full 39-champion roster lives in `src/data/champions.ts`. The engine must stay data-free: it receives champions and state, never imports the roster.

## Verification
- `npx tsc --noEmit` must exit 0.
- `npm test -- --run` must show 100% passing tests.
- `npm run build` must succeed.
- Backend: `npm run verify:backend` (typecheck + API/database tests).