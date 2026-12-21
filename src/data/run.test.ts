import { describe, expect, test } from 'vitest'
import {
  RUN_LENGTH,
  RUN_RELICS,
  applyRunHexes,
  applyRunRelics,
  makeRunEnemy,
  nextRunSeed,
  runEnemyBudget,
  runRelicChoices,
  runSpoils,
} from './run'
import { makeChampion, CHAMPION_DEFS } from './champions'
import { validateTeam } from '../engine/combatEngine'

describe('Salt Road Run generation', () => {
  test('the star budget climbs from 15 to the 19 cap', () => {
    expect(runEnemyBudget(1)).toBe(15)
    expect(runEnemyBudget(RUN_LENGTH)).toBeGreaterThanOrEqual(19)
    for (let d = 1; d <= RUN_LENGTH; d += 1) {
      expect(runEnemyBudget(d)).toBeLessThanOrEqual(19)
    }
  })

  test('enemies are a legal five-champion warband within budget', () => {
    for (let d = 1; d <= RUN_LENGTH; d += 1) {
      const team = makeRunEnemy(d, nextRunSeed(1000 + d))
      expect(team).toHaveLength(5)
      expect(new Set(team.map((c) => c.col)).size).toBe(5)
      expect(team.reduce((sum, c) => sum + c.star, 0)).toBeLessThanOrEqual(19)
      expect(validateTeam(team.map((c) => ({ ...c }))).valid).toBe(true)
    }
  })

  test('the same seed reproduces the same enemy line', () => {
    const a = makeRunEnemy(4, 424242).map((c) => `${c.id}:${c.col}`)
    const b = makeRunEnemy(4, 424242).map((c) => `${c.id}:${c.col}`)
    expect(a).toEqual(b)
  })

  test('the final engagement crowns a boss', () => {
    const team = makeRunEnemy(RUN_LENGTH, 777)
    expect(team.some((c) => c.name === 'The King Reborn')).toBe(true)
  })

  test('relics buff a copy of the warband without mutating the input', () => {
    const base = [makeChampion(CHAMPION_DEFS[0], 0), makeChampion(CHAMPION_DEFS[8], 4)]
    const before = base.map((c) => ({ hp: c.hp, atk: c.atk }))
    const buffed = applyRunRelics(base, ['whetstone', 'salt-plate'], 99)
    expect(buffed[0].atk).toBe(before[0].atk + 1)
    expect(buffed[0].hp).toBe(before[0].hp + 2)
    expect(base[0].atk).toBe(before[0].atk)
    expect(base[0].hp).toBe(before[0].hp)
  })

  test('star-restricted relics only touch their band', () => {
    const base = [makeChampion(CHAMPION_DEFS[0], 0), makeChampion(CHAMPION_DEFS[4], 4)]
    const buffed = applyRunRelics(base, ['sworn-edge'], 7)
    expect(buffed[0].atk).toBe(base[0].atk) // 3★ untouched
    expect(buffed[1].atk).toBe(base[1].atk + 2) // 4★ sworn edge
  })

  test('hex nail exposes exactly one enemy', () => {
    const enemy = makeRunEnemy(2, 55)
    const hexed = applyRunHexes(enemy, ['hex-nail'], 3)
    expect(hexed.filter((c) => c.exposed)).toHaveLength(1)
  })

  test('reward choices are three unowned relics', () => {
    const owned = [RUN_RELICS[0].id, RUN_RELICS[1].id]
    const choices = runRelicChoices(12345, owned)
    expect(choices).toHaveLength(3)
    expect(new Set(choices).size).toBe(3)
    for (const id of choices) expect(owned).not.toContain(id)
  })

  test('spoils grow with depth and pay more for the boss', () => {
    expect(runSpoils(3, true).brass).toBeGreaterThan(runSpoils(1, true).brass)
    expect(runSpoils(RUN_LENGTH, true).brass).toBeGreaterThan(runSpoils(1, true).brass)
    expect(runSpoils(3, false).brass).toBeLessThan(runSpoils(3, true).brass)
  })
})
