import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { emptyProfile, mergeProfiles, normalizeProfile } from '../src/profile'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

let app: FastifyInstance

beforeAll(async () => {
  process.env.BCRYPT_ROUNDS = '4'
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  if (app) await app.close()
  await closeDb()
})

async function guestWithProfile(gems: number) {
  const session = (await app.inject({ method: 'POST', url: '/auth/guest', payload: {} })).json()
  await app.db.query(
    `INSERT INTO player_profiles (account_id, version, data) VALUES ($1, 1, $2::jsonb)
     ON CONFLICT (account_id)
     DO UPDATE SET data = EXCLUDED.data, version = player_profiles.version + 1, updated_at = now()`,
    [session.account.id, JSON.stringify({ ...emptyProfile(), gems })],
  )
  return session as { accessToken: string; account: { id: string } }
}

const unlock = (token: string, championId: string) =>
  app.inject({
    method: 'POST',
    url: '/economy/unlock',
    headers: { authorization: `Bearer ${token}` },
    payload: { championId },
  })

const intent = (
  token: string,
  payload: { intentId: string; delta: number; reason?: string; championId?: string },
) =>
  app.inject({
    method: 'POST',
    url: '/economy/intent',
    headers: { authorization: `Bearer ${token}` },
    payload,
  })

async function profileOf(accountId: string) {
  const { rows } = await app.db.query<{ version: number; data: unknown }>(
    'SELECT version, data FROM player_profiles WHERE account_id = $1',
    [accountId],
  )
  return { version: rows[0].version, data: normalizeProfile(rows[0].data) }
}

async function ledgerOf(accountId: string) {
  const { rows } = await app.db.query<{ intent_id: string; delta: number }>(
    'SELECT intent_id, delta FROM gem_ledger WHERE account_id = $1 ORDER BY applied_at',
    [accountId],
  )
  return rows
}

describe('authoritative gem spends', () => {
  test('a retried unlock never double-spends', async () => {
    const session = await guestWithProfile(500)

    const first = await unlock(session.accessToken, 'pitch-slinger')
    expect(first.statusCode).toBe(200)
    expect(first.json()).toMatchObject({ charged: true, price: 80 })
    expect(first.json().data.gems).toBe(420)
    expect(first.json().data.unlockedChampions).toContain('pitch-slinger')

    // Same request again: idempotent, no second charge.
    const retry = await unlock(session.accessToken, 'pitch-slinger')
    expect(retry.statusCode).toBe(200)
    expect(retry.json()).toMatchObject({ charged: false, alreadyOwned: true })
    expect(retry.json().data.gems).toBe(420)
  })

  test('an unaffordable unlock is refused and leaves the balance alone', async () => {
    const session = await guestWithProfile(100)
    const res = await unlock(session.accessToken, 'salt-kings-effigy')
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ error: 'insufficient-gems', price: 450 })

    const { rows } = await app.db.query<{ data: unknown }>(
      'SELECT data FROM player_profiles WHERE account_id = $1',
      [session.account.id],
    )
    expect(normalizeProfile(rows[0].data).gems).toBe(100)
  })

  test('unknown champions and missing auth are rejected', async () => {
    const session = await guestWithProfile(500)
    expect((await unlock(session.accessToken, 'not-a-champion')).statusCode).toBe(404)
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/economy/unlock',
          payload: { championId: 'pitch-slinger' },
        })
      ).statusCode,
    ).toBe(401)
  })
})

describe('idempotent economy intents', () => {
  test('an offline earn applies exactly once and replays as a no-op', async () => {
    const session = await guestWithProfile(100)

    const first = await intent(session.accessToken, {
      intentId: 'earn-stage-1',
      delta: 50,
      reason: 'stage-first-clear',
    })
    expect(first.statusCode).toBe(200)
    expect(first.json()).toMatchObject({ applied: true, replay: false, gems: 150 })

    const replay = await intent(session.accessToken, {
      intentId: 'earn-stage-1',
      delta: 50,
      reason: 'stage-first-clear',
    })
    expect(replay.statusCode).toBe(200)
    expect(replay.json()).toMatchObject({ applied: false, replay: true, gems: 150 })

    expect((await profileOf(session.account.id)).data.gems).toBe(150)
    expect(await ledgerOf(session.account.id)).toHaveLength(1)
  })

  test('an offline unlock applies once: champion stays, replay never double-debits', async () => {
    const session = await guestWithProfile(500)

    const first = await intent(session.accessToken, {
      intentId: 'unlock-pitch-slinger',
      delta: -80,
      reason: 'unlock',
      championId: 'pitch-slinger',
    })
    expect(first.statusCode).toBe(200)
    expect(first.json()).toMatchObject({ applied: true, replay: false, gems: 420 })
    expect(first.json().unlockedChampions).toContain('pitch-slinger')

    const replay = await intent(session.accessToken, {
      intentId: 'unlock-pitch-slinger',
      delta: -80,
      reason: 'unlock',
      championId: 'pitch-slinger',
    })
    expect(replay.statusCode).toBe(200)
    expect(replay.json()).toMatchObject({ applied: false, replay: true, gems: 420 })
    expect(replay.json().unlockedChampions).toContain('pitch-slinger')

    const profile = await profileOf(session.account.id)
    expect(profile.data.gems).toBe(420)
    expect(profile.data.unlockedChampions).toContain('pitch-slinger')
    expect(await ledgerOf(session.account.id)).toHaveLength(1)
  })

  test('a spend beyond the server balance is refused with no ledger row or phantom unlock', async () => {
    const session = await guestWithProfile(50)

    const res = await intent(session.accessToken, {
      intentId: 'unlock-too-expensive',
      delta: -80,
      reason: 'unlock',
      championId: 'pitch-slinger',
    })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ error: 'insufficient-gems', gems: 50, applied: false })

    const profile = await profileOf(session.account.id)
    expect(profile.data.gems).toBe(50)
    expect(profile.data.unlockedChampions).not.toContain('pitch-slinger')
    expect(await ledgerOf(session.account.id)).toHaveLength(0)
  })

  test('a conflicting retry resolves deterministically to the original intent', async () => {
    const session = await guestWithProfile(100)

    const first = await intent(session.accessToken, { intentId: 'conflict-1', delta: 40 })
    expect(first.json()).toMatchObject({ applied: true, gems: 140 })

    // Same id, different payload: the ledger wins, nothing is re-applied.
    const conflicting = await intent(session.accessToken, {
      intentId: 'conflict-1',
      delta: -90,
    })
    expect(conflicting.statusCode).toBe(200)
    expect(conflicting.json()).toMatchObject({ applied: false, replay: true, delta: 40, gems: 140 })
    expect((await profileOf(session.account.id)).data.gems).toBe(140)

    // A mismatched unlock price is rejected before touching the ledger.
    const mismatch = await intent(session.accessToken, {
      intentId: 'bad-price',
      delta: -10,
      championId: 'pitch-slinger',
    })
    expect(mismatch.statusCode).toBe(400)
    expect(mismatch.json().error).toBe('price-mismatch')
  })

  test('merging never resurrects spent gems and still unions unlocks', () => {
    const server = normalizeProfile({ gems: 20, unlockedChampions: ['pitch-slinger'] })
    const staleLocal = normalizeProfile({ gems: 100, unlockedChampions: ['salt-kings-effigy'] })
    const merged = mergeProfiles(server, staleLocal)
    expect(merged.gems).toBe(20)
    expect(merged.unlockedChampions).toEqual(
      expect.arrayContaining(['pitch-slinger', 'salt-kings-effigy']),
    )
  })
})
