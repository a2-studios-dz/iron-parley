import { beforeEach, describe, expect, test } from 'vitest'
import {
  clearStoredWarband,
  readStoredWarband,
  validateWarband,
  WARBAND_STORAGE_KEY,
  writeStoredWarband,
} from './warbandSelection'
import { CHAMPION_DEFS, makeChampion } from '../data/champions'
import { ALL_CHAMPION_IDS } from '../data/unlocks'

const unlocked = [...ALL_CHAMPION_IDS]

function team(ids: string[]) {
  return ids.map((id, col) => makeChampion(CHAMPION_DEFS.find((d) => d.id === id)!, col))
}

const fiveLevies = CHAMPION_DEFS.filter((d) => d.star === 3)
  .slice(0, 5)
  .map((d) => d.id)

beforeEach(() => {
  localStorage.clear()
})

describe('validateWarband', () => {
  test('accepts exactly five unlocked champions in unique columns under 19 stars', () => {
    expect(validateWarband(team(fiveLevies), unlocked)).toEqual({ valid: true })
  })

  test('rejects anything but exactly five champions', () => {
    expect(validateWarband(team(fiveLevies.slice(0, 4)), unlocked).valid).toBe(false)
    const six = team([...fiveLevies, CHAMPION_DEFS[10].id])
    expect(validateWarband(six, unlocked).valid).toBe(false)
  })

  test('rejects a duplicate champion and a duplicate column', () => {
    const duplicateChampion = team(fiveLevies)
    duplicateChampion[4] = { ...duplicateChampion[0], col: 4 }
    expect(validateWarband(duplicateChampion, unlocked).reason).toMatch(/only once/)

    const duplicateColumn = team(fiveLevies)
    duplicateColumn[4] = { ...duplicateColumn[4], col: 0 }
    expect(validateWarband(duplicateColumn, unlocked).reason).toMatch(/unique column/)
  })

  test('rejects locked champions by name', () => {
    const lockedId = fiveLevies[2]
    const result = validateWarband(team(fiveLevies), unlocked.filter((id) => id !== lockedId))
    expect(result.valid).toBe(false)
    expect(result.reason).toMatch(/Locked champion/)
    expect(result.reason).toContain(CHAMPION_DEFS.find((d) => d.id === lockedId)!.name)
  })

  test('rejects a warband over the 19-star cap', () => {
    const heavy = CHAMPION_DEFS.filter((d) => d.star === 5)
      .slice(0, 4)
      .map((d) => d.id)
      .concat(CHAMPION_DEFS.find((d) => d.star === 3)!.id)
    const result = validateWarband(team(heavy), unlocked)
    expect(result.valid).toBe(false)
    expect(result.reason).toMatch(/cap is 19/)
  })
})

describe('stored warband', () => {
  test('round-trips ids and columns and rebuilds clean stats', () => {
    const picked = team(fiveLevies)
    picked[0].hp = 9999
    writeStoredWarband(picked)
    const raw = localStorage.getItem(WARBAND_STORAGE_KEY)!
    expect(raw).not.toContain('9999')
    expect(raw).not.toContain('"hp"')

    const loaded = readStoredWarband()
    expect(loaded.status).toBe('ok')
    if (loaded.status !== 'ok') return
    expect(loaded.champions.map((c) => c.id)).toEqual(picked.map((c) => c.id))
    expect(loaded.champions.map((c) => c.col)).toEqual([0, 1, 2, 3, 4])
    expect(loaded.champions[0].hp).not.toBe(9999)
  })

  test('is empty with no saved selection', () => {
    expect(readStoredWarband()).toEqual({ status: 'empty' })
  })

  test('reports corrupt, unknown-format and unknown-champion data instead of substituting', () => {
    localStorage.setItem(WARBAND_STORAGE_KEY, '{not json')
    expect(readStoredWarband().status).toBe('invalid')

    localStorage.setItem(WARBAND_STORAGE_KEY, JSON.stringify({ version: 9, entries: [] }))
    expect(readStoredWarband().status).toBe('invalid')

    localStorage.setItem(
      WARBAND_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        entries: fiveLevies.map((id, col) => ({ id: col === 0 ? 'not-a-champion' : id, col })),
      }),
    )
    const unknown = readStoredWarband()
    expect(unknown.status).toBe('invalid')
    if (unknown.status === 'invalid') expect(unknown.reason).toMatch(/unknown champion/)
  })

  test('clear removes the selection', () => {
    writeStoredWarband(team(fiveLevies))
    clearStoredWarband()
    expect(readStoredWarband()).toEqual({ status: 'empty' })
  })
})
