/**
 * Shared economy constants.
 * The starter warband comes from the same roster the client drafts, and the
 * gem prices are used by both the client and the server so a spend can never
 * disagree about its cost.
 */

import { starterTeam } from './champions'

/** The five champions a fresh save owns: 2× 3★, 2× 4★, 1× 5★ = 19★. */
export const STARTER_CHAMPION_IDS: string[] = starterTeam().map((c) => c.id)

export const GEM_PRICE_BY_STAR: Record<3 | 4 | 5, number> = {
  3: 80,
  4: 180,
  5: 450,
}

export function gemPriceForStar(star: number): number {
  return GEM_PRICE_BY_STAR[(star === 4 || star === 5 ? star : 3) as 3 | 4 | 5]
}
