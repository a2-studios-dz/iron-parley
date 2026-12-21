import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { WebSocket } from 'ws'
import { computeAttackPreview, type GameState } from '@iron-parley/engine'
import { starterTeam } from '@iron-parley/content'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { PvpMatch } from '../src/pvp/match'
import type { ClientMessage, ServerMessage } from '@iron-parley/protocol/pvp'

const migrations = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
)

let app: FastifyInstance
let wsUrl = ''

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

class TestClient {
  ws: WebSocket
  key: string
  name: string
  inbox: ServerMessage[] = []
  private waiters: Array<(m: ServerMessage) => boolean> = []
  lastState: GameState | null = null

  constructor(key: string, name: string) {
    this.key = key
    this.name = name
    this.ws = new WebSocket(wsUrl)
    this.ws.on('message', (raw: Buffer) => {
      const message = JSON.parse(raw.toString()) as ServerMessage
      if (message.type === 'state' || message.type === 'match-start') {
        this.lastState = message.state
      }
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

  async open(options: { token?: string; resume?: { code: string; token: string } } = {}): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve())
      this.ws.once('error', reject)
    })
    this.send({ type: 'hello', playerKey: this.key, name: this.name, ...options })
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
        reject(
          new Error(
            `timeout waiting for ${type}; inbox=${JSON.stringify(this.inbox.map((m) => m.type))}`,
          ),
        )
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

const TEAM_A = [
  { defId: 'ash-road-watchman', col: 0 },
  { defId: 'khorvath-chain-binder', col: 1 },
  { defId: 'sister-hollow-tooth', col: 2 },
  { defId: 'ossuary-hound', col: 3 },
  { defId: 'solvane-eclipse-bell', col: 4 },
]

const TEAM_B = [
  { defId: 'pitch-slinger', col: 0 },
  { defId: 'vael-ash-taxer', col: 1 },
  { defId: 'orin-salt-bearer', col: 2 },
  { defId: 'ossuary-hound', col: 3 },
  { defId: 'salt-kings-effigy', col: 4 },
]

describe('B3 authoritative PvP over WebSocket', () => {
  test('two clients: room, draft, strikes, rejection, reconnect, concede and rematch', async () => {
    const a = new TestClient('key-a', 'Muse One')
    const b = new TestClient('key-b', 'Muse Two')
    await Promise.all([a.open(), b.open()])

    // Room create/join.
    a.send({ type: 'create-room' })
    const roomA = await a.waitFor('room')
    expect(roomA.code).toHaveLength(5)
    expect(roomA.status).toBe('waiting')

    b.send({ type: 'join-room', code: roomA.code })
    const roomB = await b.waitFor('room')
    expect(roomB.code).toBe(roomA.code)
    await Promise.all([a.waitFor('draft-start'), b.waitFor('draft-start')])

    // Illegal draft is rejected by the server.
    b.send({
      type: 'draft',
      champions: [
        { defId: 'solvane-eclipse-bell', col: 0 },
        { defId: 'salt-kings-effigy', col: 0 },
        { defId: 'veyra-ember-seraph', col: 1 },
        { defId: 'aurelia-sun-weeper', col: 2 },
        { defId: 'barrow-lord-morvath', col: 3 },
      ],
    })
    const rejected = await b.waitFor('reject')
    expect(rejected.reason).toMatch(/unique column/i)

    // Legal drafts.
    a.send({ type: 'draft', champions: TEAM_A })
    await a.waitFor('draft-state')
    b.send({ type: 'draft', champions: TEAM_B })
    const startA = await a.waitFor('match-start')
    const startB = await b.waitFor('match-start')
    expect(startA.you).toBe('p1')
    expect(startB.you).toBe('p2')
    expect(startA.state.activePlayer).toBe('p1')

    // Emotes are fixed, broadcast, and rate-limited.
    a.send({ type: 'emote', emote: 'bow' })
    const emote = await b.waitFor('emote')
    expect(emote).toMatchObject({ from: 'p1', emote: 'bow' })
    a.send({ type: 'emote', emote: 'taunt' })
    const emoteReject = await a.waitFor('reject')
    expect(emoteReject.reason).toBe('Emote cooldown')

    // Out-of-turn strike is refused.
    b.send({ type: 'strike', attackerCol: 0, targetCol: 0 })
    const notYourTurn = await b.waitFor('reject')
    expect(notYourTurn.reason).toBe('Not your turn')

    // A strikes, with the client preview matching the server result exactly.
    const stateA = startA.state
    const attacker = stateA.p1.find((c) => c.alive && !c.winded)!
    const target = stateA.p2.find((c) => c.alive)!
    const preview = computeAttackPreview(stateA, attacker.col, target.col)
    a.send({ type: 'strike', attackerCol: attacker.col, targetCol: target.col })
    const stateAfterA = await a.waitFor('state')
    expect(stateAfterA.event?.text).toContain(`for ${preview.damage} damage`)
    expect(stateAfterA.state).toEqual(
      expect.objectContaining({ turn: 2, activePlayer: 'p2' }),
    )
    await b.waitFor('state') // drain B's copy of the same broadcast

    // B strikes back on their turn.
    const stateB = stateAfterA.state
    const bAttacker = stateB.p2.find((c) => c.alive && !c.winded)!
    const bTarget = stateB.p1.find((c) => c.alive)!
    b.send({ type: 'strike', attackerCol: bAttacker.col, targetCol: bTarget.col })
    const stateAfterB = await b.waitFor('state')
    expect(stateAfterB.state.turn).toBe(3)

    // Disconnect and reconnect within grace.
    a.close()
    const left = await b.waitFor('opponent-left')
    expect(left.graceMs).toBeGreaterThan(0)

    const a2 = new TestClient('key-a', 'Muse One')
    await a2.open()
    await b.waitFor('opponent-back')
    const resync = await a2.waitFor('match-start')
    expect(resync.state.turn).toBe(stateAfterB.state.turn)
    expect(resync.state.p1.map((c) => c.hp)).toEqual(stateAfterB.state.p1.map((c) => c.hp))

    // Concede ends the match with history.
    a2.send({ type: 'concede' })
    const end = await b.waitFor('match-end')
    expect(end.reason).toBe('concede')
    expect(end.winner).toBe('p2')
    const history = await b.waitFor('history')
    expect(history.events.length).toBeGreaterThan(2)

    // Rematch returns both players to the draft.
    a2.send({ type: 'rematch' })
    await a2.waitFor('rematch-state')
    b.send({ type: 'rematch' })
    await Promise.all([a2.waitFor('draft-start'), b.waitFor('draft-start')])

    a2.close()
    b.close()
  })

  test('host leaves the app, resumes the same room/seat within 5 minutes, guest joins and match starts', async () => {
    const host = new TestClient('resume-host', 'Resume Host')
    await host.open()
    host.send({ type: 'create-room' })
    const room = await host.waitFor('room')
    expect(room.code).toHaveLength(5)
    expect(room.reconnectToken).toBeTruthy()
    expect(room.you).toBe('p1')
    // The waiting room survives at least five minutes without the host.
    expect(room.graceMs).toBeGreaterThanOrEqual(5 * 60 * 1000)

    // Backgrounding the app closes the socket; the room must not close.
    host.close()
    await new Promise((resolve) => setTimeout(resolve, 120))

    const resumedHost = new TestClient('resume-host', 'Resume Host')
    await resumedHost.open({ resume: { code: room.code, token: room.reconnectToken! } })
    const resumed = await resumedHost.waitFor('room')
    expect(resumed.code).toBe(room.code)
    expect(resumed.you).toBe('p1')
    expect(resumed.players[0].connected).toBe(true)

    // The guest joins the same code and the draft begins.
    const guest = new TestClient('resume-guest', 'Resume Guest')
    await guest.open()
    guest.send({ type: 'join-room', code: room.code })
    await resumedHost.waitFor('draft-start')
    await guest.waitFor('draft-start')

    resumedHost.send({ type: 'draft', champions: TEAM_A })
    guest.send({ type: 'draft', champions: TEAM_B })
    const startHost = await resumedHost.waitFor('match-start')
    const startGuest = await guest.waitFor('match-start')
    expect(startHost.you).toBe('p1')
    expect(startGuest.you).toBe('p2')

    // Exact-damage preview equals what the engine applies.
    const state = startHost.state
    const attacker = state.p1.find((c) => c.alive && !c.winded)!
    const target = state.p2.find((c) => c.alive)!
    const preview = computeAttackPreview(state, attacker.col, target.col)
    resumedHost.send({ type: 'strike', attackerCol: attacker.col, targetCol: target.col })
    const applied = await resumedHost.waitFor('state')
    expect(applied.event?.text).toContain(`for ${preview.damage} damage`)
    const before = target.hp
    const afterState = applied.state.p2.find((c) => c.col === target.col)
    expect((afterState?.hp ?? before - preview.damage)).toBe(before - preview.damage)

    resumedHost.close()
    guest.close()
  })

  test('host picks the shared arena and unlisted champions are refused', async () => {
    const a = new TestClient('key-arena-a', 'Host')
    const b = new TestClient('key-arena-b', 'Guest')
    await Promise.all([a.open(), b.open()])

    a.send({ type: 'create-room', arena: 'eclipse-bell' })
    const roomA = await a.waitFor('room')
    expect(roomA.arena).toBe('eclipse-bell')

    b.send({ type: 'join-room', code: roomA.code })
    const roomB = await b.waitFor('room')
    expect(roomB.arena).toBe('eclipse-bell')
    await Promise.all([a.waitFor('draft-start'), b.waitFor('draft-start')])

    // A champion outside the submitted unlock list is rejected.
    b.send({ type: 'draft', champions: TEAM_B, unlocked: ['ossuary-hound'] })
    const rejected = await b.waitFor('reject')
    expect(rejected.reason).toMatch(/not unlocked/i)

    // Both sides draft legally and the shared arena reaches match-start.
    a.send({ type: 'draft', champions: TEAM_A, unlocked: TEAM_A.map((c) => c.defId) })
    await a.waitFor('draft-state')
    b.send({ type: 'draft', champions: TEAM_B, unlocked: TEAM_B.map((c) => c.defId) })
    const startA = await a.waitFor('match-start')
    const startB = await b.waitFor('match-start')
    expect(startA.arena).toBe('eclipse-bell')
    expect(startB.arena).toBe('eclipse-bell')

    a.close()
    b.close()
  })

  test('chess clock times out the active player', () => {
    const match = new PvpMatch(starterTeam(), starterTeam(), 0, 1000)
    expect(match.checkClock(500).timedOut).toBe(false)
    const result = match.checkClock(1500)
    expect(result.timedOut).toBe(true)
    expect(result.winner).toBe('p2')
  })

  test('ranked queue pairs two clients and reports rating changes', async () => {
    const a = new TestClient('rank-key-a', 'Rank A')
    const b = new TestClient('rank-key-b', 'Rank B')
    await Promise.all([a.open(), b.open()])

    a.send({ type: 'queue', ranked: true })
    await a.waitFor('queue-status')
    b.send({ type: 'queue', ranked: true })

    const room = await a.waitFor('room')
    expect(room.ranked).toBe(true)
    await Promise.all([a.waitFor('draft-start'), b.waitFor('draft-start')])

    a.send({ type: 'draft', champions: TEAM_A })
    b.send({ type: 'draft', champions: TEAM_B })
    const startA = await a.waitFor('match-start')
    const startB = await b.waitFor('match-start')
    expect(startA.ranked).toBe(true)
    expect(startB.ranked).toBe(true)
    expect(startA.opponentKey).toBe('rank-key-b')

    a.send({ type: 'concede' })
    const end = await a.waitFor('match-end')
    expect(end.winner).toBe(startA.you === 'p1' ? 'p2' : 'p1')

    const ratingA = await a.waitFor('rating-update')
    const ratingB = await b.waitFor('rating-update')
    expect(ratingA.you.delta).toBeLessThan(0)
    expect(ratingB.you.delta).toBeGreaterThan(0)
    expect(ratingA.you.tier).toBeTruthy()

    a.close()
    b.close()
  })
})
