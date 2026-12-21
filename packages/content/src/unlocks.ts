/**
 * Champion unlock rules.
 * Five starters are available from the first launch; the rest come from
 * campaign milestones or a direct gem unlock. No packs, no randomness.
 */

import { CHAMPION_DEFS } from './champions'

export type UnlockKind = 'starter' | 'stage' | 'gems'

export interface ChampionUnlock {
  kind: UnlockKind
  text: string
  stageId?: string
  gems?: number
}

/** 2× 3★, 2× 4★, 1× 5★ = 19★, a complete and competitive starter warband. */
export const STARTER_CHAMPION_IDS = [
  'ash-road-watchman',
  'ossuary-hound',
  'khorvath-chain-binder',
  'sister-hollow-tooth',
  'solvane-eclipse-bell',
]

export const GEM_PRICE_BY_STAR: Record<3 | 4 | 5, number> = {
  3: 80,
  4: 180,
  5: 450,
}

/** One champion is awarded per campaign stage, plus the chapter bosses. */
export const STAGE_UNLOCKS: Record<string, string> = {
  'marches-1': 'pitch-slinger',
  'marches-2': 'toll-road-pikeman',
  'marches-3': 'orin-salt-bearer',
  'toll-1': 'vael-ash-taxer',
  'toll-2': 'abbot-marcus',
  'toll-3': 'lady-genevieve',
  'throne-1': 'maeg-iron-weaver',
  'throne-2': 'barrow-lord-morvath',
  'throne-3': 'aurelia-sun-weeper',
}

const STAGE_TEXT: Record<string, string> = {
  'marches-1': 'Clear The Broken Gate',
  'marches-2': 'Clear Cinder Ford',
  'marches-3': 'Clear The Hollow Bell',
  'toll-1': 'Clear Sunken Causeway',
  'toll-2': 'Clear The Gilded Customs',
  'toll-3': "Clear Tax-Collector's Pyre",
  'throne-1': 'Clear The Weeping Stair',
  'throne-2': 'Clear Throne Approach',
  'throne-3': 'Clear The Salt Throne',
}

export const ALL_CHAMPION_IDS = CHAMPION_DEFS.map((d) => d.id)

export function championUnlock(id: string): ChampionUnlock {
  if (STARTER_CHAMPION_IDS.includes(id)) {
    return { kind: 'starter', text: 'Starter warband' }
  }
  const stageEntry = Object.entries(STAGE_UNLOCKS).find(([, champion]) => champion === id)
  if (stageEntry) {
    return {
      kind: 'stage',
      stageId: stageEntry[0],
      text: STAGE_TEXT[stageEntry[0]] ?? 'Campaign reward',
    }
  }
  const def = CHAMPION_DEFS.find((d) => d.id === id)
  const gems = GEM_PRICE_BY_STAR[(def?.star ?? 3) as 3 | 4 | 5]
  return { kind: 'gems', text: 'Direct unlock', gems }
}

/** Gem price for a champion, or 0 when it is earned from the campaign. */
export function championGemPrice(id: string): number {
  const unlock = championUnlock(id)
  return unlock.kind === 'gems' ? (unlock.gems ?? 0) : 0
}

/** Champions newly awarded by clearing a stage. */
export function championIdsUnlockedByStage(stageId: string): string[] {
  const id = STAGE_UNLOCKS[stageId]
  return id ? [id] : []
}

/**
 * Documented earn rates (client-side economy):
 * - campaign first clear: 4 + stage level gems
 * - weekly contract claim: 3 gems
 * - starting migration grant: 300 gems for existing save files
 * A 3★ costs 80, a 4★ 180, a 5★ 450.
 */
export const GEM_EARN_RATES = {
  stageFirstClear: '4 + stage level',
  contractClaim: 3,
  migrationGrant: 300,
}
