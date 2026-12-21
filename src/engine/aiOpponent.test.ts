import { describe, expect, test } from 'vitest'
import type { Champion } from './types'
import { chooseAIMove } from './aiOpponent'
import { createInitialState } from './combatEngine'

function champ(overrides: Partial<Champion> = {}): Champion {
  return {
    id: 'test-champ',
    name: 'Test Champ',
    star: 3,
    hp: 10,
    maxHp: 10,
    atk: 4,
    col: 0,
    alive: true,
    exposed: false,
    winded: false,
    guarded: false,
    cooldown: 0,
    ...overrides,
  }
}

describe('AI difficulty', () => {
  test('calamity prefers a lethal target over a healthy one', () => {
    const state = createInitialState(
      [champ({ id: 'a', col: 0, atk: 6 })],
      [
        champ({ id: 'wounded', col: 1, hp: 3, maxHp: 10 }),
        champ({ id: 'healthy', col: 2, hp: 18, maxHp: 18 }),
      ],
    )
    const move = chooseAIMove(state, 'calamity')
    expect(move.kind).toBe('attack')
    expect(move.targetCol).toBe(1)
  })

  test('every difficulty returns a legal move shape', () => {
    const state = createInitialState(
      [champ({ id: 'a', col: 2, atk: 5 })],
      [champ({ id: 'b', col: 2, hp: 12 })],
    )
    for (const difficulty of ['levy', 'sworn', 'calamity'] as const) {
      const move = chooseAIMove(state, difficulty)
      expect(move.kind).toBeDefined()
      expect(typeof move.score).toBe('number')
    }
  })
})
