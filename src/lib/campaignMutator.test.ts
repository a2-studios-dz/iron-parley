import { describe, expect, test } from 'vitest'
import { CHAMPION_DEFS, makeChampion } from '../data/champions'
import { CAMPAIGN_MUTATORS } from '../data/campaign'
import { applyCampaignMutator } from './campaignMutator'

const team = () =>
  [3, 4, 5].map((star, col) => {
    const def = CHAMPION_DEFS.find((d) => d.star === star)!
    return makeChampion(def, col)
  })

describe('campaign mutators', () => {
  test('salt wind raises only 3★ attack', () => {
    const before = team()
    const after = applyCampaignMutator(before, CAMPAIGN_MUTATORS['salt-wind'], 'player')
    expect(after[0].atk).toBe(before[0].atk + 1)
    expect(after[1].atk).toBe(before[1].atk)
    expect(after[2].atk).toBe(before[2].atk)
    expect(after.map((c) => c.hp)).toEqual(before.map((c) => c.hp))
  })

  test('enemy-only bonuses never touch the player side', () => {
    const before = team()
    const enemy = applyCampaignMutator(before, CAMPAIGN_MUTATORS['iron-tax'], 'enemy')
    const player = applyCampaignMutator(before, CAMPAIGN_MUTATORS['iron-tax'], 'player')
    expect(enemy[0].maxHp).toBe(before[0].maxHp + 2)
    expect(player[0].maxHp).toBe(before[0].maxHp)
  })

  test('stars, ids and columns are never changed and HP stays positive', () => {
    for (const mutator of Object.values(CAMPAIGN_MUTATORS)) {
      const before = team()
      const after = applyCampaignMutator(before, mutator, 'enemy')
      after.forEach((champ, i) => {
        expect(champ.star).toBe(before[i].star)
        expect(champ.id).toBe(before[i].id)
        expect(champ.col).toBe(before[i].col)
        expect(champ.hp).toBeGreaterThan(0)
        expect(champ.maxHp).toBeGreaterThanOrEqual(champ.hp)
      })
    }
  })
})
