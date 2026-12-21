import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { WebSocket } from 'ws'
import { computeAttackPreview, type GameState } from '@iron-parley/engine'
import { starterTeam } from '@iron-parley/content'
import type { ClientMessage, ServerMessage } from '@iron-parley/protocol/pvp'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

let app: FastifyInstance
let wsUrl = ''
let ip = 0
const nextIp = () => `10.11.0.${++ip}`

interface Account {
  id: string
  username: string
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

const http = (account: Account, method: 'GET' | 'POST', url: string, payload?: unknown) =>
  app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${account.accessToken}` },
    ...(payload === undefined ? {} : { payload: payload as object }),
  })

class TestClient {
  ws: WebSocket
  inbox: ServerMessage[] = []
  private waiters: Array<(m: ServerMessage) => boolean> = []
  lastState: GameState | null = null

  constructor(private key: string, private name: string) {
    this.ws = new WebSocket(wsUrl)
    this.ws.on('message', (raw: Buffer) => {
      const message = JSON.parse(raw.toString()) as ServerMessage
      if (message.type === 'state' || message.type === 'match-start') this.lastState = message.state
      let consumed = false
      this.waiters = this.waiters.filter((waiter) => {
        if (consumed) return true
        if (waiter(message)) {
          consumed = true
          return false
        }
        return true
      })
      if (!consumed) this.inbox.push(message)
    })
  }

  async open(token: string, resume?: { code: string; token: string }): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve())
      this.ws.once('error', reject)
    })
    this.send({ type: 'hello', playerKey: this.key, name: this.name, token, resume })
    await this.waitFor('welcome')
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message))
  }

  waitFor<T extends ServerMessage['type']>(
    type: T,
    timeoutMs = 6000,
  ): Promise<Extract<ServerMessage, { type: T }>> {
    type Message = Extract<ServerMessage, { type: T }>
    const index = this.inbox.findIndex((m) => m.type === type)
    if (index >= 0) return Promise.resolve(this.inbox.splice(index, 1)[0] as Message)
    return new Promise<Message>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== check)
        reject(new Error(`timeout waiting for ${type}; inbox=${JSON.stringify(this.inbox.map((m) => m.type))}`))
      }, timeoutMs)
      const check = (message: ServerMessage) => {
        if (message.type !== type) return false
        clearTimeout(timer)
        resolve(message as Message)
        return true
      }
      this.waiters.push(check)
    })
  }

  close(): void {
    this.ws.close()
  }
}

beforeAll(async () => {
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.listen({ host: '127.0.0.1', port: 0 })
  const address = app.server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  wsUrl = `ws://127.0.0.1:${port}/ws`
})

afterAll(async () => {
  if (app) await app.close()
  await closeDb()
})

describe('two accounts: friends, presence, invite, room, draft and an exact strike', () => {
  test('the whole flow works end to end', async () => {
    const a = await register('Duel Alpha')
    const b = await register('Duel Beta')

    // Friend request by username, accepted by B.
    expect((await http(a, 'POST', '/friends/request', { query: 'duel BETA' })).statusCode).toBe(200)
    expect(
      (await http(b, 'POST', '/friends/respond', { accountId: a.id, accept: true })).statusCode,
    ).toBe(200)

    // Both open the duelling socket with their account tokens.
    const clientA = new TestClient('duel-key-a', 'Duel Alpha')
    await clientA.open(a.accessToken)

    // Presence from the real hub: B is offline, so nothing shows online yet.
    let friendsA = (await http(a, 'GET', '/friends')).json().friends
    expect(friendsA.find((f: { accountId: string }) => f.accountId === b.id).online).toBe(false)

    // A opens a private room and invites B to it.
    clientA.send({ type: 'create-room', arena: 'salt-throne' })
    const room = await clientA.waitFor('room')
    expect(room.code).toHaveLength(5)
    expect(room.reconnectToken).toBeTruthy()

    const invite = await http(a, 'POST', '/friends/invite', { friendId: b.id, roomCode: room.code })
    expect(invite.statusCode).toBe(200)

    // B is notified through the stored invite and accepts it.
    const invites = (await http(b, 'GET', '/friends/invites')).json().invites
    expect(invites).toHaveLength(1)
    const accepted = await http(b, 'POST', `/friends/invites/${invites[0].id}/respond`, {
      accept: true,
    })
    expect(accepted.json()).toMatchObject({ status: 'accepted', roomCode: room.code })

    // B joins the same room.
    const clientB = new TestClient('duel-key-b', 'Duel Beta')
    await clientB.open(b.accessToken)
    clientB.send({ type: 'join-room', code: accepted.json().roomCode })
    await clientA.waitFor('draft-start')
    await clientB.waitFor('draft-start')

    // Presence now sees B through the hub heartbeat.
    friendsA = (await http(a, 'GET', '/friends')).json().friends
    expect(friendsA.find((f: { accountId: string }) => f.accountId === b.id).online).toBe(true)

    // Both draft the starter warband (registered accounts are checked against
    // their server profile unlocks).
    const team = starterTeam().map((c) => ({ defId: c.id, col: c.col }))
    clientA.send({ type: 'draft', champions: team, token: a.accessToken })
    clientB.send({ type: 'draft', champions: team, token: b.accessToken })
    const startA = await clientA.waitFor('match-start')
    const startB = await clientB.waitFor('match-start')
    expect(startA.you).toBe('p1')
    expect(startB.you).toBe('p2')

    // Exact-damage preview equals the server's applied strike.
    const state = startA.state
    const attacker = state.p1.find((c) => c.alive && !c.winded)!
    const target = state.p2.find((c) => c.alive)!
    const preview = computeAttackPreview(state, attacker.col, target.col)
    expect(preview.valid).toBe(true)
    clientA.send({ type: 'strike', attackerCol: attacker.col, targetCol: target.col })
    const applied = await clientA.waitFor('state')
    expect(applied.event?.text).toContain(`for ${preview.damage} damage`)
    const wounded = applied.state.p2.find((c) => c.col === target.col)
    expect(wounded?.hp ?? target.hp - preview.damage).toBe(target.hp - preview.damage)

    clientA.close()
    clientB.close()
  })
})
