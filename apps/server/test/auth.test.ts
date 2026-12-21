import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

let app: FastifyInstance
let ip = 0
/** Each call gets its own client address so the per-IP rate limit is isolated. */
const nextIp = () => `10.0.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}`

const post = (url: string, payload: unknown, remoteAddress = nextIp()) =>
  app.inject({ method: 'POST', url, payload: payload as object, remoteAddress })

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

describe('accounts by username and password', () => {
  test('guest session can read /auth/me', async () => {
    const res = await post('/auth/guest', {})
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

  test('register a username, then sign in with case and spacing variants', async () => {
    const reg = await post('/auth/register', {
      username: 'Aymen aouni',
      password: 'correct horse battery',
    })
    expect(reg.statusCode).toBe(201)
    const account = reg.json().account
    expect(account.username).toBe('Aymen aouni')
    expect(account.publicId).toMatch(/^aymen-aouni#\d{4}$/)
    expect(account.kind).toBe('registered')

    for (const username of ['aymen aouni', '  AYMEN   AOUNI  ', 'Aymen aouni']) {
      const login = await post('/auth/login', { username, password: 'correct horse battery' })
      expect(login.statusCode).toBe(200)
      expect(login.json().account.id).toBe(account.id)
    }
  })

  test('duplicate usernames are refused case- and space-insensitively', async () => {
    await post('/auth/register', { username: 'Duplicate Name', password: 'a long password' })
    const dup = await post('/auth/register', {
      username: '  duplicate    NAME ',
      password: 'another password',
    })
    expect(dup.statusCode).toBe(409)
    expect(dup.json().error).toBe('username-taken')
  })

  test('a wrong password is refused without revealing the account', async () => {
    await post('/auth/register', { username: 'Wrong Pass', password: 'the right password' })
    const bad = await post('/auth/login', { username: 'Wrong Pass', password: 'not it at all' })
    expect(bad.statusCode).toBe(401)
    expect(bad.json().error).toBe('invalid-credentials')

    const missing = await post('/auth/login', { username: 'Nobody Here', password: 'whatever 1' })
    expect(missing.statusCode).toBe(401)
    expect(missing.json().error).toBe('invalid-credentials')
  })

  test('the session survives: refresh issues a working token, logout revokes it', async () => {
    const reg = await post('/auth/register', {
      username: 'Persistent One',
      password: 'keep me signed in',
    })
    const session = reg.json()

    const refreshed = await post('/auth/refresh', { refreshToken: session.refreshToken })
    expect(refreshed.statusCode).toBe(200)
    const next = refreshed.json()
    expect(next.refreshToken).not.toBe(session.refreshToken)

    const me = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${next.accessToken}` },
    })
    expect(me.statusCode).toBe(200)
    expect(me.json().account.username).toBe('Persistent One')

    const logout = await post('/auth/logout', { refreshToken: next.refreshToken })
    expect(logout.statusCode).toBe(204)

    const after = await post('/auth/refresh', { refreshToken: next.refreshToken })
    expect(after.statusCode).toBe(401)
  })

  test('a replayed refresh token revokes the whole family', async () => {
    const guest = (await post('/auth/guest', {})).json()
    const first = await post('/auth/refresh', { refreshToken: guest.refreshToken })
    expect(first.statusCode).toBe(200)
    const rotated = first.json()

    const replay = await post('/auth/refresh', { refreshToken: guest.refreshToken })
    expect(replay.statusCode).toBe(401)
    expect(replay.json().error).toBe('refresh-reused')

    const after = await post('/auth/refresh', { refreshToken: rotated.refreshToken })
    expect(after.statusCode).toBe(401)
  })

  test('register and login are rate limited per address', async () => {
    const ip = '10.9.9.9'
    const codes: number[] = []
    for (let i = 0; i < 7; i += 1) {
      const res = await post(
        '/auth/login',
        { username: 'Rate Limited', password: 'wrong password' },
        ip,
      )
      codes.push(res.statusCode)
    }
    expect(codes).toContain(429)
  })

  test('password reset by email is gone', async () => {
    const res = await post('/auth/password/request', { email: 'nobody@example.com' })
    expect(res.statusCode).toBe(404)
  })

  test('profile access requires a bearer token', async () => {
    const res = await app.inject({ method: 'GET', url: '/profile' })
    expect(res.statusCode).toBe(401)
  })
})
