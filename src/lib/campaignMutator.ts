/**
 * Applies a campaign twist to a warband.
 * Stat-only and deterministic: stars, abilities and columns never change.
 */

import type { Champion } from '../engine/types'
import type { CampaignMutator } from '../data/campaign'

export function applyCampaignMutator(
  team: Champion[],
  mutator: CampaignMutator,
  side: 'player' | 'enemy',
): Champion[] {
  return team.map((champ) => {
    const star = champ.star as 3 | 4 | 5
    let atk = mutator.atkByStar?.[star] ?? 0
    let hp = mutator.hpByStar?.[star] ?? 0
    if (side === 'enemy') {
      atk += mutator.enemyAtk ?? 0
      hp += mutator.enemyHp ?? 0
    }
    if (atk === 0 && hp === 0) return champ
    return {
      ...champ,
      atk: Math.max(1, champ.atk + atk),
      hp: Math.max(1, champ.hp + hp),
      maxHp: Math.max(1, champ.maxHp + hp),
    }
  })
}
