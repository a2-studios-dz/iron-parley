import { beforeEach, describe, expect, test } from 'vitest'
import { useProfileStore } from '../store/profileStore'
import { STARTER_CHAMPION_IDS } from '../data/unlocks'
import type { EconomyIntentResult } from '../api/cloud'
import {
  baselineEconomy,
  clearIntents,
  enqueueIntent,
  list,
  newIntentId,
  replayPendingIntents,
  replayQueue,
  type GemIntent,
} from './economyIntents'

const SESSION_KEY = 'iron-parley-session-v1'

function result(intent: GemIntent, overrides: Partial<EconomyIntentResult> = {}): EconomyIntentResult {
  return {
    intentId: intent.id,
    delta: intent.delta,
    applied: true,
    replay: false,
    gems: 100,
    unlockedChampions: [...STARTER_CHAMPION_IDS],
    profileVersion: 1,
    ...overrides,
  }
}

function fakeSession() {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      accessToken: 'token',
      refreshToken: 'refresh',
      account: { id: 'account-1', kind: 'guest', displayName: 'Guest', email: null },
    }),
  )
}

beforeEach(() => {
  localStorage.clear()
  clearIntents()
  useProfileStore.setState({
    gems: 0,
    unlockedChampions: [...STARTER_CHAMPION_IDS],
  })
})

describe('intent queue', () => {
  test('enqueue keeps a stable id and never duplicates a retry', () => {
    const id = newIntentId()
    expect(id).toBeTruthy()
    expect(newIntentId()).not.toBe(id)

    const first = enqueueIntent({ id, delta: 50 })
    const retry = enqueueIntent({ id, delta: 50 })

    expect(retry).toEqual(first)
    expect(list()).toHaveLength(1)
    expect(list()[0].id).toBe(id)
  })

  test('baseline undoes pending earns, spends and unlocks exactly once', () => {
    const pending: GemIntent[] = [
      { id: 'a', delta: 50, createdAt: 1 },
      { id: 'b', delta: -80, championId: 'pitch-slinger', createdAt: 2 },
    ]
    const baseline = baselineEconomy(120, [...STARTER_CHAMPION_IDS, 'pitch-slinger'], pending)
    // 120 - (50 - 80) = 150, and the optimistic unlock is removed.
    expect(baseline.gems).toBe(150)
    expect(baseline.unlockedChampions).not.toContain('pitch-slinger')
    expect(baseline.unlockedChampions).toEqual(expect.arrayContaining([...STARTER_CHAMPION_IDS]))
  })
})

describe('replay', () => {
  test('posts intents strictly in queue order', async () => {
    const pending: GemIntent[] = [
      { id: 'one', delta: 10, createdAt: 1 },
      { id: 'two', delta: -20, createdAt: 2 },
      { id: 'three', delta: 5, createdAt: 3 },
    ]
    const seen: string[] = []
    const outcome = await replayQueue(pending, async (intent) => {
      seen.push(intent.id)
      return result(intent)
    })

    expect(seen).toEqual(['one', 'two', 'three'])
    expect(outcome.applied).toEqual(['one', 'two', 'three'])
    expect(outcome.remaining).toEqual([])
  })

  test('a retry reuses the same id instead of creating a new intent', async () => {
    const pending: GemIntent[] = [
      { id: 'keep-me', delta: 25, createdAt: 1 },
      { id: 'after', delta: 5, createdAt: 2 },
    ]
    let offline = true
    const post = async (intent: GemIntent) => {
      if (intent.id === 'keep-me' && offline) {
        offline = false
        throw Object.assign(new Error('offline'), { status: 0 })
      }
      return result(intent)
    }

    const first = await replayQueue(pending, post)
    expect(first.applied).toEqual([])
    expect(first.remaining.map((i) => i.id)).toEqual(['keep-me', 'after'])

    const second = await replayQueue(first.remaining, post)
    expect(second.applied).toEqual(['keep-me', 'after'])
  })

  test('a refused spend is recorded, reverted and the server balance adopted', async () => {
    fakeSession()
    useProfileStore.setState({
      gems: 20,
      unlockedChampions: [...STARTER_CHAMPION_IDS, 'pitch-slinger'],
    })
    enqueueIntent({ id: 'refused-unlock', delta: -80, championId: 'pitch-slinger' })

    const refusals: string[] = []
    const outcome = await replayPendingIntents({
      post: async () => {
        throw Object.assign(new Error('conflict'), {
          status: 409,
          body: { error: 'insufficient-gems', gems: 100 },
        })
      },
      fetchProfile: async () => ({ gems: 100, unlockedChampions: [...STARTER_CHAMPION_IDS] }),
      onRefused: (refusal) => refusals.push(refusal.intent.id),
    })

    expect(outcome?.refused.map((r) => r.intent.id)).toEqual(['refused-unlock'])
    expect(refusals).toEqual(['refused-unlock'])
    expect(list()).toEqual([])
    expect(useProfileStore.getState().gems).toBe(100)
    expect(useProfileStore.getState().unlockedChampions).not.toContain('pitch-slinger')
  })

  test('offline PvE never touches the queue without a session', async () => {
    enqueueIntent({ id: 'offline-only', delta: 12 })
    const outcome = await replayPendingIntents()
    expect(outcome).toBeNull()
    expect(list().map((i) => i.id)).toEqual(['offline-only'])
  })
})
