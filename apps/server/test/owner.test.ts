import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { CHAMPION_DEFS } from '@iron-parley/content'
import { STARTER_CHAMPION_IDS } from '@iron-parley/content/economy'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const ALL_IDS = CHAMPION_DEFS.map((d) => d.id)

let app: FastifyInstance
let ip = 0
let ownerSession: Awaited<ReturnType<typeof register>>
const nextIp = () => `10.7.0.${++ip}`

const post = (url: string, payload: unknown) =>
  app.inject({ method: 'POST', url, payload: payload as object, remoteAddress: nextIp() })

async function register(username: string) {
  const res = await post('/auth/register', { username, password: 'a strong password' })
  expect(res.statusCode).toBe(201)
  return res.json() as { accessToken: string; account: { id: string; username: string } }
}

async function profileOf(accessToken: string) {
  const res = await app.inject({
    method: 'GET',
    url: '/profile',
    headers: { authorization: `Bearer ${accessToken}` },
  })
  return res.json() as { data: { unlockedChampions: string[] } }
}

beforeAll(async () => {
  process.env.OWNER_USERNAME = 'Owner Prime'
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  delete process.env.OWNER_USERNAME
  if (app) await app.close()
  await closeDb()
})

describe('owner account grant', () => {
  test('the owner username receives all 39 champions', async () => {
    ownerSession = await register('Owner Prime')
    const profile = await profileOf(ownerSession.accessToken)
    expect(profile.data.unlockedChampions).toHaveLength(ALL_IDS.length)
    expect([...profile.data.unlockedChampions].sort()).toEqual([...ALL_IDS].sort())
  })

  test('a normal account keeps only the starter champions', async () => {
    const normal = await register('Normal Player')
    const profile = await profileOf(normal.accessToken)
    expect([...profile.data.unlockedChampions].sort()).toEqual([...STARTER_CHAMPION_IDS].sort())
  })

  test('case and spacing variants match the owner name', async () => {
    const login = await post('/auth/login', {
      username: '  oWNER   prime ',
      password: 'a strong password',
    })
    expect(login.statusCode).toBe(200)
    const profile = await profileOf(login.json().accessToken)
    expect(profile.data.unlockedChampions).toHaveLength(ALL_IDS.length)
  })

  test('other names never match, even when they look close', async () => {
    for (const name of ['Owner Prime II', 'OwnerPrime', 'Owner', 'Prime Owner']) {
      const account = await register(name)
      const profile = await profileOf(account.accessToken)
      expect(profile.data.unlockedChampions.length).toBe(STARTER_CHAMPION_IDS.length)
    }
  })

  test('the grant is re-applied on login and stays idempotent', async () => {
    const db = await getDb()
    // Simulate a cloud save that lost the grant (e.g. an old profile row).
    await db.query(
      `UPDATE player_profiles
          SET data = jsonb_set(data, '{unlockedChampions}', '[]')
        WHERE account_id = $1`,
      [ownerSession.account.id],
    )
    const login = await post('/auth/login', {
      username: 'owner prime',
      password: 'a strong password',
    })
    expect(login.statusCode).toBe(200)
    const profile = await profileOf(login.json().accessToken)
    expect(profile.data.unlockedChampions).toHaveLength(ALL_IDS.length)

    // Logging in again changes nothing.
    const again = await post('/auth/login', {
      username: 'OWNER PRIME',
      password: 'a strong password',
    })
    expect(again.statusCode).toBe(200)
    expect((await profileOf(again.json().accessToken)).data.unlockedChampions).toHaveLength(
      ALL_IDS.length,
    )
  })
})
