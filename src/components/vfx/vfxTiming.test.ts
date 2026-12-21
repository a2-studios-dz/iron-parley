import { describe, expect, test } from 'vitest'
import { dur, effectLife, setVfxSpeed } from './vfxCore'
import type { VfxEvent } from '../../store/gameStore'

const event = (over: Partial<VfxEvent>): VfxEvent => ({
  id: 'test',
  type: 'direct-clash',
  timestamp: 0,
  ...over,
})

describe('VFX pacing', () => {
  test('the base pace trims authored durations', () => {
    setVfxSpeed(1)
    expect(dur(1)).toBeCloseTo(0.72)
    expect(dur(0.5)).toBeCloseTo(0.36)
  })

  test('2x halves every duration', () => {
    setVfxSpeed(2)
    expect(dur(1)).toBeCloseTo(0.36)
    setVfxSpeed(1)
  })

  test('off yields zero-length effects', () => {
    setVfxSpeed(0)
    expect(dur(1)).toBe(0)
    expect(effectLife(event({ type: 'direct-clash', attackerStar: 5 }))).toBe(0)
    setVfxSpeed(1)
  })

  test('every battle effect completes within 1.2s at 1x', () => {
    setVfxSpeed(1)
    for (const star of [3, 4, 5] as const) {
      expect(effectLife(event({ type: 'direct-clash', attackerStar: star }))).toBeLessThanOrEqual(1200)
      expect(effectLife(event({ type: 'cross-strike', attackerStar: star }))).toBeLessThanOrEqual(1200)
    }
    for (const type of ['guarded', 'heal-bloom', 'grave', 'eclipse-mark', 'splash'] as const) {
      expect(effectLife(event({ type }))).toBeLessThanOrEqual(1200)
    }
  })

  test('2x shortens effect lifetimes further', () => {
    setVfxSpeed(2)
    const fast = effectLife(event({ type: 'direct-clash', attackerStar: 5 }))
    setVfxSpeed(1)
    const normal = effectLife(event({ type: 'direct-clash', attackerStar: 5 }))
    expect(fast).toBeLessThan(normal)
  })
})
