/**
 * Champion unlock rules.
 * Five starters are available from the first launch; the rest come from
 * campaign milestones or a direct gem unlock. No packs, no randomness.
 */

import { CHAMPION_DEFS } from './champions'
import { ALL_STAGES, getStage } from './campaign'
import { GEM_PRICE_BY_STAR, STARTER_CHAMPION_IDS } from '@iron-parley/content/economy'

export { GEM_PRICE_BY_STAR, STARTER_CHAMPION_IDS }

export type UnlockKind = 'starter' | 'stage' | 'gems'

export interface ChampionUnlock {
  kind: UnlockKind
  text: string
  stageId?: string
  gems?: number
}

/**
 * One champion is awarded every other stage. Champions are ordered by star,
 * so the early road teaches 3★ levies and the later chapters hand out the
 * 4★ and 5★ names. Anything not awarded is a direct gem unlock.
 */
const STARTERS = new Set(STARTER_CHAMPION_IDS)
const AWARDABLE = CHAMPION_DEFS.filter((d) => !STARTERS.has(d.id)).sort(
  (a, b) => a.star - b.star || a.id.localeCompare(b.id),
)

export const STAGE_UNLOCKS: Record<string, string> = {}
const seenAwards = new Set<string>()
ALL_STAGES.forEach((stage, i) => {
  // Spread the 34 non-starters across the 45-stage road, in star order.
  const champion = AWARDABLE[Math.min(AWARDABLE.length - 1, Math.floor((i * AWARDABLE.length) / ALL_STAGES.length))]
  if (seenAwards.has(champion.id)) return
  seenAwards.add(champion.id)
  STAGE_UNLOCKS[stage.id] = champion.id
})

export const ALL_CHAMPION_IDS = CHAMPION_DEFS.map((d) => d.id)

export function championUnlock(id: string): ChampionUnlock {
  if (STARTERS.has(id)) {
    return { kind: 'starter', text: 'Starter warband' }
  }
  const def = CHAMPION_DEFS.find((d) => d.id === id)
  const gems = GEM_PRICE_BY_STAR[(def?.star ?? 3) as 3 | 4 | 5]
  const stageId = Object.entries(STAGE_UNLOCKS).find(([, champion]) => champion === id)?.[0]
  if (stageId) {
    return {
      kind: 'stage',
      stageId,
      text: `Clear ${getStage(stageId)?.name ?? 'a campaign stage'}`,
      gems,
    }
  }
  return { kind: 'gems', text: 'Direct unlock', gems }
}

/** Gem price for a champion; 0 means it is a starter. */
export function championGemPrice(id: string): number {
  if (STARTERS.has(id)) return 0
  const def = CHAMPION_DEFS.find((d) => d.id === id)
  return GEM_PRICE_BY_STAR[(def?.star ?? 3) as 3 | 4 | 5]
}

/** Champions newly awarded by clearing a stage. */
export function championIdsUnlockedByStage(stageId: string): string[] {
  const id = STAGE_UNLOCKS[stageId]
  return id ? [id] : []
}

/**
 * Documented earn rates (client-side economy):
 * - campaign first clear: 4 + stage level gems (45 stages: 1215 gems total)
 * - weekly contract claim: 3 gems
 * - save migration grant: 300 gems for existing save files
 * All 34 non-starters are also earned from campaign stages; gems are an
 * optional early unlock. A 3★ costs 80, a 4★ 180, a 5★ 450.
 */
export const GEM_EARN_RATES = {
  stageFirstClear: '4 + stage level',
  campaignTotal: 1215,
  contractClaim: 3,
  migrationGrant: 300,
}
