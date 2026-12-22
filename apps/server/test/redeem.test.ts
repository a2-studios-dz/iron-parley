import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { generateRedeemCodeSet, seedRedeemCode } from '../src/redeem/service'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

// Valid format: IP + 20 symbols from the unambiguous alphabet.
const CODE_A = 'IPABCDEFGHJKLMNPQRSTUV'
const CODE_B = 'IPVWXYZABCDEFGHJKLMNPQ'
const CODE_C = 'IPPQRSTUVWXYZABCDEFGHJ'
const CODE_UNSEEDED = `IP${'Z'.repeat(20)}`

let app: FastifyInstance
let ip = 0
const nextIp = () => `10.8.0.${++ip}`

const post = (url: string, payload: unknown, token?: string) =>
  app.inject({
    method: 'POST',
    url,
    payload: payload as object,
    remoteAddress: nextIp(),
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })

async function register(username: string): Promise<{ token: string; id: string }> {
  const res = await post('/auth/register', { username, password: 'a strong password' })
  expect(res.statusCode).toBe(201)
  const body = res.json() as { accessToken: string; account: { id: string } }
  return { token: body.accessToken, id: body.account.id }
}

async function gemsOf(token: string): Promise<number> {
  const res = await app.inject({
    method: 'GET',
    url: '/profile',
    headers: { authorization: `Bearer ${token}` },
  })
  return (res.json() as { data: { gems: number } }).data.gems
}

beforeAll(async () => {
  process.env.REDEEM_CODE_PEPPER = 'test-pepper-that-is-long-enough-1234'
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()

  expect(await seedRedeemCode(db, { code: CODE_A, gems: 100, label: 'test' })).toBe(true)
  expect(await seedRedeemCode(db, { code: CODE_A, gems: 100, label: 'test' })).toBe(false)
  await seedRedeemCode(db, { code: CODE_B, gems: 50, label: 'concurrent' })
  await seedRedeemCode(db, { code: CODE_C, gems: 25, label: 'rate-limit' })
})

afterAll(async () => {
  if (app) await app.close()
  await closeDb()
})

describe('redeem codes', () => {
  test('unauthenticated requests are rejected', async () => {
    const res = await post('/redeem', { code: CODE_A })
    expect(res.statusCode).toBe(401)
  })

  test('an unknown code is invalid and grants nothing', async () => {
    const { token } = await register('redeem-invalid')
    const res = await post('/redeem', { code: CODE_UNSEEDED }, token)
    expect(res.statusCode).toBe(400)
    expect(res.json()).toEqual({ error: 'invalid-code' })
    expect(await gemsOf(token)).toBe(0)
  })

  test('a valid code grants once and returns the authoritative balance', async () => {
    const { token } = await register('redeem-valid')
    const first = await post('/redeem', { code: CODE_A }, token)
    expect(first.statusCode).toBe(200)
    expect(first.json()).toEqual({ ok: true, gems: 100, balance: 100 })

    const second = await post('/redeem', { code: CODE_A }, token)
    expect(second.statusCode).toBe(409)
    expect(second.json()).toEqual({ error: 'already-redeemed' })
    expect(await gemsOf(token)).toBe(100)
  })

  test('a different account can redeem the same code once', async () => {
    const { token } = await register('redeem-other')
    const res = await post('/redeem', { code: CODE_A }, token)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ ok: true, gems: 100, balance: 100 })
    expect((await post('/redeem', { code: CODE_A }, token)).statusCode).toBe(409)
  })

  test('concurrent double-submit grants exactly once', async () => {
    const { token } = await register('redeem-race')
    const [a, b] = await Promise.all([
      post('/redeem', { code: CODE_B }, token),
      post('/redeem', { code: CODE_B }, token),
    ])
    const statuses = [a.statusCode, b.statusCode].sort()
    expect(statuses).toEqual([200, 409])
    expect(await gemsOf(token)).toBe(50)
  })

  test('per-account rate limit refuses further attempts', async () => {
    const { token } = await register('redeem-limit')
    for (let i = 0; i < 10; i += 1) {
      const res = await post('/redeem', { code: CODE_UNSEEDED }, token)
      expect(res.statusCode).toBe(400)
    }
    const blocked = await post('/redeem', { code: CODE_C }, token)
    expect(blocked.statusCode).toBe(429)
    expect(blocked.json()).toEqual({ error: 'rate-limited' })
    expect(await gemsOf(token)).toBe(0)
  })

  test('the database and audit trail never contain the plaintext code', async () => {
    const db = await getDb()
    const { rows: codes } = await db.query<Record<string, unknown>>('SELECT * FROM redeem_codes')
    const { rows: attempts } = await db.query<Record<string, unknown>>('SELECT * FROM redeem_attempts')
    const serialized = JSON.stringify([codes, attempts])
    expect(serialized).not.toContain(CODE_A)
    expect(serialized).not.toContain(CODE_B)
    expect(serialized).not.toContain(CODE_UNSEEDED)
    for (const attempt of attempts) {
      const fingerprint = attempt.code_fingerprint
      if (typeof fingerprint === 'string') expect(fingerprint.length).toBeLessThanOrEqual(12)
    }
  })

  test('the generated initial set has unique codes and exactly one 1000-gem code', () => {
    const set = generateRedeemCodeSet(25)
    expect(set).toHaveLength(25)
    expect(new Set(set.map((c) => c.code)).size).toBe(25)
    expect(set.filter((c) => c.gems === 1000)).toHaveLength(1)
    for (const entry of set) {
      expect(entry.gems).toBeGreaterThanOrEqual(10)
      expect(entry.gems).toBeLessThanOrEqual(1000)
      expect(entry.code).toMatch(/^IP[A-Z2-9]{20}$/)
    }
  })
})
