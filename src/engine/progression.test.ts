import { describe, expect, test } from 'vitest'
import {
  OATH_RANKS,
  levelFromTotalXp,
  levelTitle,
  nextOathRank,
  oathBonuses,
  totalXpForLevel,
  xpForLevel,
} from './progression'

describe('level curve', () => {
  test('each level costs more than the last', () => {
    expect(xpForLevel(2)).toBeGreaterThan(xpForLevel(1))
    expect(xpForLevel(10)).toBeGreaterThan(xpForLevel(9))
  })

  test('levels resolve at their exact XP boundaries', () => {
    expect(levelFromTotalXp(0)).toMatchObject({ level: 1, xpIntoLevel: 0 })
    expect(levelFromTotalXp(xpForLevel(1))).toMatchObject({ level: 2, xpIntoLevel: 0 })
    expect(levelFromTotalXp(totalXpForLevel(3))).toMatchObject({ level: 3, xpIntoLevel: 0 })
    expect(levelFromTotalXp(totalXpForLevel(3) + 25)).toMatchObject({
      level: 3,
      xpIntoLevel: 25,
    })
  })

  test('progress stays within the current level bar', () => {
    const info = levelFromTotalXp(totalXpForLevel(4) + 40)
    expect(info.level).toBe(4)
    expect(info.progress).toBeGreaterThanOrEqual(0)
    expect(info.progress).toBeLessThan(1)
  })

  test('titles climb with level', () => {
    expect(levelTitle(1)).toBe('Road-Bound')
    expect(levelTitle(5)).toBe('Banner-Captain')
    expect(levelTitle(16)).toBe('Crown-Breaker')
  })
})

describe('warband oath', () => {
  test('bonuses accumulate with rank', () => {
    expect(oathBonuses(0)).toEqual({ hp: 0, atk: 0 })
    expect(oathBonuses(1)).toEqual({ hp: 1, atk: 0 })
    expect(oathBonuses(3)).toEqual({ hp: 2, atk: 1 })
    expect(oathBonuses(5)).toEqual({ hp: 3, atk: 2 })
  })

  test('next rank advances then completes', () => {
    expect(nextOathRank(0)?.rank).toBe(1)
    expect(nextOathRank(4)?.rank).toBe(5)
    expect(nextOathRank(5)).toBeNull()
  })

  test('five ranks exist with rising costs', () => {
    expect(OATH_RANKS).toHaveLength(5)
    for (let i = 1; i < OATH_RANKS.length; i += 1) {
      expect(OATH_RANKS[i].cost).toBeGreaterThan(OATH_RANKS[i - 1].cost)
    }
  })
})
