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
const nextIp = () => `10.11.0.${++ip}`
const savedOwner = process.env.OWNER_USERNAME

const post = (url: string, payload: unknown) =>
  app.inject({ method: 'POST', url, payload: payload as object, remoteAddress: nextIp() })

const register = (username: string) =>
  post('/auth/register', { username, password: 'a strong password' })

async function profileOf(accessToken: string) {
  const res = await app.inject({
    method: 'GET',
    url: '/profile',
    headers: { authorization: `Bearer ${accessToken}` },
  })
  return res.json() as { data: { unlockedChampions: string[] } }
}

beforeAll(async () => {
  // The reserved identities work with OWNER_USERNAME unset and no secret.
  delete process.env.OWNER_USERNAME
  delete process.env.RESERVED_CLAIM_SECRET
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  if (savedOwner === undefined) delete process.env.OWNER_USERNAME
  else process.env.OWNER_USERNAME = savedOwner
  if (app) await app.close()
  await closeDb()
})

describe('reserved identities are first-come, no secret', () => {
  test('limitless registers without a secret as limitless#1 with 39/39', async () => {
    const res = await register('Limitless')
    expect(res.statusCode).toBe(201)
    expect(res.json().account.publicId).toBe('limitless#1')
    const profile = await profileOf(res.json().accessToken)
    expect([...profile.data.unlockedChampions].sort()).toEqual([...ALL_IDS].sort())
  })

  test('moon registers without a secret as moon#2 with 39/39', async () => {
    const res = await register('moon')
    expect(res.statusCode).toBe(201)
    expect(res.json().account.publicId).toBe('moon#2')
    const profile = await profileOf(res.json().accessToken)
    expect([...profile.data.unlockedChampions].sort()).toEqual([...ALL_IDS].sort())
  })

  test('a second registration of a reserved name is rejected', async () => {
    for (const name of ['LIMITLESS', '  Moon ']) {
      const res = await register(name)
      expect(res.statusCode, name).toBe(409)
      expect(res.json().error, name).toBe('username-taken')
    }
    // The real owner still signs in normally.
    const login = await post('/auth/login', { username: 'limitless', password: 'a strong password' })
    expect(login.statusCode).toBe(200)
    expect(login.json().account.publicId).toBe('limitless#1')
  })

  test('a normal user is unaffected: normal ID, starter unlocks', async () => {
    const res = await register('Ordinary Wanderer')
    expect(res.statusCode).toBe(201)
    expect(res.json().account.publicId).toMatch(/^ordinary-wanderer#\d+$/)
    expect(res.json().account.publicId).not.toMatch(/^(limitless#1|moon#2)$/)
    const profile = await profileOf(res.json().accessToken)
    expect([...profile.data.unlockedChampions].sort()).toEqual([...STARTER_CHAMPION_IDS].sort())
  })
})
