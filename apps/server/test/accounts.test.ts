import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { CHAMPION_DEFS } from '@iron-parley/content'
import { STARTER_CHAMPION_IDS } from '@iron-parley/content/economy'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { emptyProfile } from '../src/profile'
import { hashPassword, verifyPassword } from '../src/auth/passwords'
import { runAccountBootMigration } from '../src/accounts/boot'
import { findAccountByHandle } from '../src/friends/service'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const ALL_IDS = CHAMPION_DEFS.map((d) => d.id)

let app: FastifyInstance
let ip = 0
const nextIp = () => `10.9.0.${++ip}`
let ownerId = ''

const post = (url: string, payload: unknown) =>
  app.inject({ method: 'POST', url, payload: payload as object, remoteAddress: nextIp() })

async function profileOf(accessToken: string) {
  const res = await app.inject({
    method: 'GET',
    url: '/profile',
    headers: { authorization: `Bearer ${accessToken}` },
  })
  return res.json() as { data: { unlockedChampions: string[] } }
}

async function register(username: string) {
  const res = await post('/auth/register', { username, password: 'a strong password' })
  return res
}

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

describe('owner rename boot migration', () => {
  test('renames the old owner and keeps the exact password hash', async () => {
    const db = await getDb()
    ownerId = randomUUID()
    const originalHash = await hashPassword('the old owner password')
    await db.query(
      `INSERT INTO accounts
         (id, kind, username, username_key, discriminator, public_id, password_hash, display_name)
       VALUES ($1, 'registered', $2, $3, $4, $5, $6, $2)`,
      [ownerId, 'Aymen aouni', 'aymen aouni', '9161', 'aymen-aouni#9161', originalHash],
    )
    await db.query(
      `INSERT INTO player_profiles (account_id, version, data) VALUES ($1, 1, $2::jsonb)`,
      [ownerId, JSON.stringify(emptyProfile())],
    )

    const first = await runAccountBootMigration(db)
    expect(first.renamed).toBe(true)

    const { rows } = await db.query<{
      username: string
      username_key: string
      public_id: string
      discriminator: string
      password_hash: string
    }>('SELECT username, username_key, public_id, discriminator, password_hash FROM accounts WHERE id = $1', [
      ownerId,
    ])
    expect(rows[0].username).toBe('limitless')
    expect(rows[0].username_key).toBe('limitless')
    expect(rows[0].public_id).toBe('limitless#1')
    expect(rows[0].discriminator).toBe('1')
    // The hash is byte-identical: the same password still verifies.
    expect(rows[0].password_hash).toBe(originalHash)
    expect(await verifyPassword('the old owner password', rows[0].password_hash)).toBe(true)

    // 39/39 is a server-side grant, not a display trick.
    const profile = await profileOf(
      (await post('/auth/login', { username: 'limitless', password: 'the old owner password' })).json()
        .accessToken,
    )
    expect(profile.data.unlockedChampions).toHaveLength(ALL_IDS.length)
  })

  test('the old owner name no longer signs in, the new one does', async () => {
    const old = await post('/auth/login', {
      username: 'Aymen aouni',
      password: 'the old owner password',
    })
    expect(old.statusCode).toBe(401)
    const renamed = await post('/auth/login', {
      username: '  LIMITLESS ',
      password: 'the old owner password',
    })
    expect(renamed.statusCode).toBe(200)
    expect(renamed.json().account.publicId).toBe('limitless#1')
  })

  test('a second boot is idempotent', async () => {
    const db = await getDb()
    const before = await db.query<{ password_hash: string; updated_at: string }>(
      'SELECT password_hash, updated_at FROM accounts WHERE id = $1',
      [ownerId],
    )
    const second = await runAccountBootMigration(db)
    expect(second.renamed).toBe(false)
    expect(second.granted).toEqual([])
    const after = await db.query<{ password_hash: string; updated_at: string }>(
      'SELECT password_hash, updated_at FROM accounts WHERE id = $1',
      [ownerId],
    )
    expect(after.rows[0]).toEqual(before.rows[0])
  })
})

describe('reserved identities', () => {
  test('a reserved name registers first-come without any secret', async () => {
    const first = await register('Moon')
    expect(first.statusCode).toBe(201)
    expect(first.json().account.publicId).toBe('moon#2')
    const profile = await profileOf(first.json().accessToken)
    expect([...profile.data.unlockedChampions].sort()).toEqual([...ALL_IDS].sort())

    // Once created the unique indexes keep it: no second moon, any case.
    const taken = await register('MOON')
    expect(taken.statusCode).toBe(409)
    expect(taken.json().error).toBe('username-taken')

    // The owner signs in normally afterwards.
    const login = await post('/auth/login', { username: 'moon', password: 'a strong password' })
    expect(login.statusCode).toBe(200)
    expect(login.json().account.publicId).toBe('moon#2')
  })

  test('a normal user keeps a normal ID and the starter unlocks', async () => {
    const res = await register('Somebody Else')
    expect(res.statusCode).toBe(201)
    expect(res.json().account.publicId).toMatch(/^somebody-else#\d+$/)
    expect(res.json().account.publicId).not.toBe('moon#2')
    expect((await profileOf(res.json().accessToken)).data.unlockedChampions).toHaveLength(
      STARTER_CHAMPION_IDS.length,
    )
  })
})

describe('friend discovery', () => {
  test('finds limitless#1 and moon#2 by public ID and by username', async () => {
    const db = await getDb()
    for (const query of ['limitless#1', 'LIMITLESS#1', 'limitless', ' Moon ', 'moon#2', 'moon']) {
      const found = await findAccountByHandle(db, query)
      expect(found, query).toBeTruthy()
      expect(found!.public_id, query).toMatch(/^(limitless#1|moon#2)$/)
    }
  })

  test('the friends route resolves both handles', async () => {
    const searcher = (await register('Searching Soul')).json()
    const byName = await app.inject({
      method: 'POST',
      url: '/friends/request',
      headers: { authorization: `Bearer ${searcher.accessToken}` },
      payload: { query: 'limitless' },
    })
    expect(byName.statusCode).toBe(200)
    expect(byName.json().friend.publicId).toBe('limitless#1')

    const other = (await register('Another Soul')).json()
    const byId = await app.inject({
      method: 'POST',
      url: '/friends/request',
      headers: { authorization: `Bearer ${other.accessToken}` },
      payload: { query: 'moon#2' },
    })
    expect(byId.statusCode).toBe(200)
    expect(byId.json().friend.publicId).toBe('moon#2')
  })
})
