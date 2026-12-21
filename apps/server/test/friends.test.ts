import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { isOnline, markOffline, markOnline, resetPresence } from '../src/presence'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

let app: FastifyInstance
let ip = 0
const nextIp = () => `10.8.0.${++ip}`

interface Account {
  id: string
  username: string
  publicId: string
  accessToken: string
}

async function register(username: string): Promise<Account> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { username, password: 'a strong password' },
    remoteAddress: nextIp(),
  })
  expect(res.statusCode).toBe(201)
  const body = res.json()
  return { ...body.account, accessToken: body.accessToken }
}

const auth = (account: Account) => ({ authorization: `Bearer ${account.accessToken}` })

const get = (account: Account, url: string) => app.inject({ method: 'GET', url, headers: auth(account) })

const post = (account: Account, url: string, payload: unknown) =>
  app.inject({ method: 'POST', url, headers: auth(account), payload: payload as object })

beforeAll(async () => {
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  resetPresence()
  if (app) await app.close()
  await closeDb()
})

describe('friends', () => {
  test('request by username, accept, list, remove', async () => {
    const a = await register('Friend Alpha')
    const b = await register('Friend Beta')

    const request = await post(a, '/friends/request', { query: '  friend   BETA ' })
    expect(request.statusCode).toBe(200)
    expect(request.json().friend.accountId).toBe(b.id)

    const bList = (await get(b, '/friends')).json()
    expect(bList.incoming.map((f: { accountId: string }) => f.accountId)).toEqual([a.id])
    expect(bList.friends).toHaveLength(0)

    const accept = await post(b, '/friends/respond', { accountId: a.id, accept: true })
    expect(accept.statusCode).toBe(200)

    const aList = (await get(a, '/friends')).json()
    expect(aList.friends.map((f: { accountId: string }) => f.accountId)).toEqual([b.id])
    expect(aList.outgoing).toHaveLength(0)

    const remove = await app.inject({
      method: 'DELETE',
      url: `/friends/${b.id}`,
      headers: auth(a),
    })
    expect(remove.statusCode).toBe(204)
    expect((await get(a, '/friends')).json().friends).toHaveLength(0)
  })

  test('add by full public ID and decline an incoming request', async () => {
    const a = await register('Id Sender')
    const b = await register('Id Target')
    const c = await register('Id Other')

    const byId = await post(a, '/friends/request', { query: b.publicId.toUpperCase() })
    expect(byId.statusCode).toBe(200)
    expect(byId.json().friend.accountId).toBe(b.id)

    const declined = await post(b, '/friends/respond', { accountId: a.id, accept: false })
    expect(declined.statusCode).toBe(200)
    expect((await get(b, '/friends')).json().incoming).toHaveLength(0)

    // An unknown handle is a clean 404.
    const missing = await post(c, '/friends/request', { query: 'Nobody At All' })
    expect(missing.statusCode).toBe(404)

    // You cannot add yourself.
    const self = await post(c, '/friends/request', { query: c.username })
    expect(self.statusCode).toBe(400)
  })

  test('presence reflects the heartbeat and drops when the socket goes', async () => {
    const a = await register('Presence A')
    const b = await register('Presence B')
    await post(a, '/friends/request', { query: b.username })
    await post(b, '/friends/respond', { accountId: a.id, accept: true })

    markOnline(b.id)
    expect(isOnline(b.id)).toBe(true)
    let list = (await get(a, '/friends')).json()
    expect(list.friends.find((f: { accountId: string }) => f.accountId === b.id).online).toBe(true)

    markOffline(b.id)
    expect(isOnline(b.id)).toBe(false)
    list = (await get(a, '/friends')).json()
    expect(list.friends.find((f: { accountId: string }) => f.accountId === b.id).online).toBe(false)
  })

  test('a duel invite is stored server-side and resolves to the room code', async () => {
    const a = await register('Invite Host')
    const b = await register('Invite Guest')

    // Not friends yet: refused.
    const refused = await post(a, '/friends/invite', { friendId: b.id, roomCode: 'ABCDE' })
    expect(refused.statusCode).toBe(403)

    await post(a, '/friends/request', { query: b.username })
    await post(b, '/friends/respond', { accountId: a.id, accept: true })

    const invite = await post(a, '/friends/invite', { friendId: b.id, roomCode: 'abcde' })
    expect(invite.statusCode).toBe(200)
    const inviteId = invite.json().invite.id as string

    const pending = (await get(b, '/friends/invites')).json().invites
    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({ roomCode: 'ABCDE', fromAccountId: a.id })
    expect(pending[0].expiresInMs).toBeGreaterThan(0)

    const accepted = await post(b, `/friends/invites/${inviteId}/respond`, { accept: true })
    expect(accepted.statusCode).toBe(200)
    expect(accepted.json()).toMatchObject({ status: 'accepted', roomCode: 'ABCDE' })

    // Resolved once: it is no longer pending.
    expect((await get(b, '/friends/invites')).json().invites).toHaveLength(0)
  })
})
