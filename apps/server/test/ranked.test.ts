import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import {
  blockPlayer,
  getRating,
  isBlocked,
  leaderboard,
  listBlocks,
  matchForPlayer,
  recentMatches,
  recordRankedResult,
  saveMatchSummary,
  unblockPlayer,
} from '../src/pvp/ranked'

const migrations = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
)

let app: FastifyInstance

beforeAll(async () => {
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  if (app) await app.close()
  await closeDb()
})

describe('B4 ranked and integrity', () => {
  test('a ranked result updates both ratings symmetrically', async () => {
    const updates = await recordRankedResult(
      app.db,
      { key: 'rank-player-a', name: 'Alpha' },
      { key: 'rank-player-b', name: 'Beta' },
      'p1',
    )
    expect(updates.p1.delta).toBeGreaterThan(0)
    expect(updates.p2.delta).toBeLessThan(0)
    expect(updates.p1.rating - 1000).toBe(-(updates.p2.rating - 1000))

    const a = await getRating(app.db, 'rank-player-a')
    expect(a?.rating).toBe(updates.p1.rating)
    expect(a?.wins).toBe(1)
  })

  test('leaderboard is ordered by rating', async () => {
    await recordRankedResult(
      app.db,
      { key: 'rank-player-c', name: 'Gamma' },
      { key: 'rank-player-b', name: 'Beta' },
      'p2',
    )
    const board = await leaderboard(app.db, 10)
    for (let i = 1; i < board.length; i += 1) {
      expect(board[i - 1].rating).toBeGreaterThanOrEqual(board[i].rating)
    }
  })

  test('blocks prevent matchmaking in both directions', async () => {
    await blockPlayer(app.db, 'rank-player-a', 'rank-player-b')
    expect(await isBlocked(app.db, 'rank-player-a', 'rank-player-b')).toBe(true)
    expect(await isBlocked(app.db, 'rank-player-b', 'rank-player-a')).toBe(true)
    expect(await listBlocks(app.db, 'rank-player-a')).toContain('rank-player-b')
    await unblockPlayer(app.db, 'rank-player-a', 'rank-player-b')
    expect(await isBlocked(app.db, 'rank-player-a', 'rank-player-b')).toBe(false)
  })

  test('reports are stored through the API', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/integrity/report',
      payload: {
        reporterKey: 'rank-player-a',
        reportedKey: 'rank-player-b',
        reason: 'stalling',
        details: 'left the clock running',
        matchCode: 'ABCDE',
      },
    })
    expect(res.statusCode).toBe(201)
    expect(res.json().id).toBeTruthy()
    const { rows } = await app.db.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM pvp_reports WHERE reported_key = 'rank-player-b'",
    )
    expect(rows[0].count).toBe(1)
  })

  test('the ranked profile and season endpoints answer', async () => {
    const profile = await app.inject({
      method: 'GET',
      url: '/ranked/profile?playerKey=rank-player-a',
    })
    expect(profile.statusCode).toBe(200)
    expect(profile.json().profile.tier).toBeTruthy()

    const season = await app.inject({ method: 'GET', url: '/ranked/season' })
    expect(season.statusCode).toBe(200)
    expect(season.json().season).toBe(1)

    const board = await app.inject({ method: 'GET', url: '/ranked/leaderboard?limit=5' })
    expect(board.statusCode).toBe(200)
    expect(Array.isArray(board.json().entries)).toBe(true)
  })

  test('reports validate their reason', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/integrity/report',
      payload: {
        reporterKey: 'rank-player-a',
        reportedKey: 'rank-player-b',
        reason: 'not-a-real-reason',
      },
    })
    expect(res.statusCode).toBe(400)
  })

  test('match history is stored and scoped to its participants', async () => {
    const id = '11111111-1111-4111-8111-111111111111'
    await saveMatchSummary(app.db, {
      id,
      roomCode: 'ABCDE',
      p1: { key: 'hist-player-a', name: 'Hist A' },
      p2: { key: 'hist-player-b', name: 'Hist B' },
      winner: 'p1',
      reason: 'defeat',
      ranked: true,
      events: [
        { turn: 1, actor: 'p1', type: 'start', text: 'The warbands deploy.' },
        { turn: 2, actor: 'p1', type: 'strike', text: 'A strikes B for 5.' },
      ],
    })

    const recent = await recentMatches(app.db, 'hist-player-a', 5)
    expect(recent[0]).toMatchObject({ id, event_count: 2 })

    const detail = await matchForPlayer(app.db, id, 'hist-player-b')
    expect(detail?.events).toHaveLength(2)
    expect(await matchForPlayer(app.db, id, 'stranger-player')).toBeNull()

    const res = await app.inject({ method: 'GET', url: '/matches?playerKey=hist-player-a' })
    expect(res.statusCode).toBe(200)
    expect(res.json().matches[0].id).toBe(id)
  })

  test('rank floors hold after a bad loss', async () => {    // Push a player to Silver, then lose hard.
    await recordRankedResult(
      app.db,
      { key: 'rank-floor', name: 'Floor' },
      { key: 'rank-weak', name: 'Weak' },
      'p1',
    )
    const before = await getRating(app.db, 'rank-floor')
    expect(before).toBeTruthy()
    await recordRankedResult(
      app.db,
      { key: 'rank-floor', name: 'Floor' },
      { key: 'rank-strong', name: 'Strong' },
      'p2',
    )
    const after = await getRating(app.db, 'rank-floor')
    expect(after!.rating).toBeGreaterThanOrEqual(after!.floor)
  })
})
