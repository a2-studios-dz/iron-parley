import { describe, expect, test } from 'vitest'
import {
  RANK_TIERS,
  applyRating,
  eloDelta,
  expectedScore,
  seasonInfo,
  tierFor,
} from '../src/pvp/rating'

describe('ranked rating math', () => {
  test('equal ratings are even odds', () => {
    expect(expectedScore(1000, 1000)).toBeCloseTo(0.5)
    expect(eloDelta(1000, 1000, 1)).toBe(16)
    expect(eloDelta(1000, 1000, 0)).toBe(-16)
  })

  test('the higher rated player is favoured and gains less for a win', () => {
    expect(expectedScore(1200, 1000)).toBeGreaterThan(0.5)
    expect(eloDelta(1200, 1000, 1)).toBeLessThan(eloDelta(1000, 1200, 1))
  })

  test('a draw shifts rating toward the underdog', () => {
    expect(eloDelta(1000, 1200, 0.5)).toBeGreaterThan(0)
    expect(eloDelta(1200, 1000, 0.5)).toBeLessThan(0)
  })

  test('tiers resolve by floor', () => {
    expect(tierFor(0).id).toBe('iron')
    expect(tierFor(899).id).toBe('iron')
    expect(tierFor(900).id).toBe('bronze')
    expect(tierFor(1350).id).toBe('eclipse')
    expect(RANK_TIERS).toHaveLength(5)
  })

  test('rank floors prevent demotion after reaching a tier', () => {
    const promoted = applyRating({ rating: 1040, floor: 900, peak: 1040 }, 1000, 1)
    expect(promoted.rating).toBeGreaterThanOrEqual(1050)
    expect(promoted.floor).toBe(1050)

    const beaten = applyRating(
      { rating: 1052, floor: 1050, peak: 1180 },
      1400,
      0,
    )
    expect(beaten.rating).toBe(1050)
    expect(beaten.tier.id).toBe('silver')
  })

  test('peak never falls', () => {
    const change = applyRating({ rating: 1300, floor: 1200, peak: 1320 }, 900, 0)
    expect(change.peak).toBe(1320)
  })

  test('the season stub has a start and a reset', () => {
    const info = seasonInfo(new Date('2026-12-20T00:00:00Z'))
    expect(info.season).toBe(1)
    expect(new Date(info.resetsAt).getTime()).toBeGreaterThan(new Date(info.startedAt).getTime())
  })
})
