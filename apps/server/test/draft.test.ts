import { describe, expect, test } from 'vitest'
import { starterTeam } from '@iron-parley/content'
import { validateDraft, validateUnlocks } from '../src/pvp/draft'

const starterEntries = () => starterTeam().map((c) => ({ defId: c.id, col: c.col }))

describe('server draft validation', () => {
  test('accepts a legal 19★ starter draft', () => {
    const result = validateDraft(starterEntries())
    expect(result.ok).toBe(true)
  })

  test('rejects duplicate columns and over-cap warbands', () => {
    const entries = starterEntries()
    entries[1] = { ...entries[1], col: 0 }
    expect(validateDraft(entries).ok).toBe(false)

    const fiveCalamities = Array.from({ length: 5 }, (_, col) => ({
      defId: 'solvane-eclipse-bell',
      col,
    }))
    expect(validateDraft(fiveCalamities).ok).toBe(false)
  })

  test('unlock check is advisory but rejects an unlisted champion', () => {
    const entries = [{ defId: 'ash-road-watchman', col: 0 }]
    expect(validateUnlocks(entries, ['ash-road-watchman', 'ossuary-hound'])).toBeNull()
    expect(validateUnlocks(entries, ['ossuary-hound'])).toMatch(/not unlocked/)
    expect(validateUnlocks(entries, undefined)).toBeNull()
  })
})
