import { describe, expect, test } from 'vitest'
import { decodeWarband, encodeWarband } from './shareCode'
import { starterTeam } from '../data/champions'

const b64 = (payload: string) =>
  btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

describe('warband share codes', () => {
  test('round-trips the starter warband', () => {
    const team = starterTeam()
    const code = encodeWarband(team)
    expect(code.startsWith('IP1-')).toBe(true)
    const decoded = decodeWarband(code)
    expect(decoded.ok).toBe(true)
    if (decoded.ok) {
      expect(decoded.champions.map((c) => `${c.id}:${c.col}`).sort()).toEqual(
        team.map((c) => `${c.id}:${c.col}`).sort(),
      )
    }
  })

  test('rejects foreign or unreadable codes', () => {
    expect(decodeWarband('hello').ok).toBe(false)
    expect(decodeWarband('IP1-###').ok).toBe(false)
    expect(decodeWarband(`IP1-${b64('a:0|b:1')}`).ok).toBe(false)
  })

  test('rejects duplicate champions and repeated columns', () => {
    const dup = decodeWarband(
      `IP1-${b64('ash-road-watchman:0|ash-road-watchman:1|pitch-slinger:2|ossuary-hound:3|solvane-eclipse-bell:4')}`,
    )
    expect(dup.ok).toBe(false)
    if (!dup.ok) expect(dup.reason).toMatch(/duplicate/i)

    const cols = decodeWarband(
      `IP1-${b64('ash-road-watchman:0|pitch-slinger:0|toll-road-pikeman:2|ossuary-hound:3|solvane-eclipse-bell:4')}`,
    )
    expect(cols.ok).toBe(false)
  })

  test('rejects a warband over the 19-star cap', () => {
    const over = decodeWarband(
      `IP1-${b64('solvane-eclipse-bell:0|salt-kings-effigy:1|aurelia-sun-weeper:2|veyra-ember-seraph:3|barrow-lord-morvath:4')}`,
    )
    expect(over.ok).toBe(false)
    if (!over.ok) expect(over.reason).toMatch(/cap/i)
  })
})
