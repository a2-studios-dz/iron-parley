import { describe, expect, test } from 'vitest'
import { CHAMPION_DEFS } from './champions'
import {
  ALL_CHAMPION_IDS,
  STAGE_UNLOCKS,
  STARTER_CHAMPION_IDS,
  championGemPrice,
  championUnlock,
} from './unlocks'

describe('champion unlocks', () => {
  test('five starters form a legal 19★ warband', () => {
    expect(STARTER_CHAMPION_IDS).toHaveLength(5)
    const stars = STARTER_CHAMPION_IDS.reduce(
      (sum, id) => sum + (CHAMPION_DEFS.find((d) => d.id === id)?.star ?? 0),
      0,
    )
    expect(stars).toBe(19)
    expect(new Set(STARTER_CHAMPION_IDS).size).toBe(5)
  })

  test('every champion is either a starter or has a gem price', () => {
    for (const id of ALL_CHAMPION_IDS) {
      if (STARTER_CHAMPION_IDS.includes(id)) {
        expect(championGemPrice(id)).toBe(0)
      } else {
        expect(championGemPrice(id), id).toBeGreaterThan(0)
      }
    }
  })

  test('campaign milestones award unique, non-starter champions', () => {
    const awarded = Object.values(STAGE_UNLOCKS)
    expect(new Set(awarded).size).toBe(awarded.length)
    for (const id of awarded) expect(STARTER_CHAMPION_IDS.includes(id), id).toBe(false)
  })

  test('a stage-locked champion still shows its gem alternative', () => {
    const [stageId, championId] = Object.entries(STAGE_UNLOCKS)[0]
    const unlock = championUnlock(championId)
    expect(unlock.kind).toBe('stage')
    expect(unlock.stageId).toBe(stageId)
    expect(unlock.gems).toBeGreaterThan(0)
  })
})
