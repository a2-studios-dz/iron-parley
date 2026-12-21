import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { clearOutbox, readOutbox } from '../src/auth/mailer'

const migrations = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
)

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

describe('B2 accounts and cloud save', () => {
  test('guest session can read /auth/me', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/guest', payload: {} })
    expect(res.statusCode).toBe(201)
    const body = res.json()
    expect(body.account.kind).toBe('guest')
    expect(body.refreshToken).toBeTruthy()

    const me = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${body.accessToken}` },
    })
    expect(me.statusCode).toBe(200)
    expect(me.json().account.id).toBe(body.account.id)
  })

  test('refresh rotates, and replaying an old token revokes the family', async () => {
    const guest = (
      await app.inject({ method: 'POST', url: '/auth/guest', payload: {} })
    ).json()

    const first = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: guest.refreshToken },
    })
    expect(first.statusCode).toBe(200)
    const rotated = first.json()
    expect(rotated.refreshToken).not.toBe(guest.refreshToken)

    const replay = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: guest.refreshToken },
    })
    expect(replay.statusCode).toBe(401)
    expect(replay.json().error).toBe('refresh-reused')

    // The whole family is revoked, including the token issued a moment ago.
    const after = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: rotated.refreshToken },
    })
    expect(after.statusCode).toBe(401)
  })

  test('register upgrades a guest, then login works', async () => {
    const guest = (
      await app.inject({ method: 'POST', url: '/auth/guest', payload: { displayName: 'Ash' } })
    ).json()

    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'Ash@Example.com',
        password: 'correct horse',
        displayName: 'Ash',
        guestId: guest.account.id,
      },
    })
    expect(reg.statusCode).toBe(201)
    expect(reg.json().account.id).toBe(guest.account.id)
    expect(reg.json().account.kind).toBe('registered')

    const dup = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'ash@example.com', password: 'another pass' },
    })
    expect(dup.statusCode).toBe(409)

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'ash@example.com', password: 'correct horse' },
    })
    expect(login.statusCode).toBe(200)

    const bad = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'ash@example.com', password: 'wrong' },
    })
    expect(bad.statusCode).toBe(401)
  })

  test('profile version conflicts and local-save migration', async () => {
    const guest = (
      await app.inject({ method: 'POST', url: '/auth/guest', payload: {} })
    ).json()
    const auth = { authorization: `Bearer ${guest.accessToken}` }

    const initial = await app.inject({ method: 'GET', url: '/profile', headers: auth })
    expect(initial.json().version).toBe(1)

    const put = await app.inject({
      method: 'PUT',
      url: '/profile',
      headers: auth,
      payload: { version: 1, data: { totalXp: 50, brass: 5, cleared: ['marches-1'] } },
    })
    expect(put.statusCode).toBe(200)
    expect(put.json().version).toBe(2)

    const stale = await app.inject({
      method: 'PUT',
      url: '/profile',
      headers: auth,
      payload: { version: 1, data: { totalXp: 99 } },
    })
    expect(stale.statusCode).toBe(409)
    expect(stale.json().error).toBe('version-conflict')

    const migrated = await app.inject({
      method: 'POST',
      url: '/profile/migrate',
      headers: auth,
      payload: { data: { totalXp: 80, brass: 3, cleared: ['marches-2'], oathRank: 2 } },
    })
    expect(migrated.statusCode).toBe(200)
    const data = migrated.json().data
    expect(data.totalXp).toBe(80)
    expect(data.brass).toBe(5)
    expect(data.cleared).toEqual(['marches-1', 'marches-2'])
    expect(data.oathRank).toBe(2)
  })

  test('password reset is emailed via the stub, single-use, and revokes sessions', async () => {
    clearOutbox()
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'reset@example.com', password: 'old password' },
    })
    const session = reg.json()

    const request = await app.inject({
      method: 'POST',
      url: '/auth/password/request',
      payload: { email: 'reset@example.com' },
    })
    expect(request.statusCode).toBe(200)

    const mail = readOutbox().find((m) => m.to === 'reset@example.com')
    const token = mail?.text.match(/token=([A-Za-z0-9_-]+)/)?.[1]
    expect(token).toBeTruthy()

    const reset = await app.inject({
      method: 'POST',
      url: '/auth/password/reset',
      payload: { token, password: 'new password' },
    })
    expect(reset.statusCode).toBe(200)

    // Every refresh token for the account is revoked.
    const oldRefresh = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    })
    expect(oldRefresh.statusCode).toBe(401)

    // The reset token cannot be used twice.
    const reuse = await app.inject({
      method: 'POST',
      url: '/auth/password/reset',
      payload: { token, password: 'third password' },
    })
    expect(reuse.statusCode).toBe(400)

    const oldLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'reset@example.com', password: 'old password' },
    })
    expect(oldLogin.statusCode).toBe(401)

    const newLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'reset@example.com', password: 'new password' },
    })
    expect(newLogin.statusCode).toBe(200)
  })

  test('password request never reveals whether an email exists', async () => {
    clearOutbox()
    const res = await app.inject({
      method: 'POST',
      url: '/auth/password/request',
      payload: { email: 'nobody@example.com' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ ok: true })
    expect(readOutbox()).toHaveLength(0)
  })

  test('profile access requires a bearer token', async () => {
    const res = await app.inject({ method: 'GET', url: '/profile' })
    expect(res.statusCode).toBe(401)
  })
})
