/**
 * Launch proof 1 - private room by code, end to end, over the LIVE backend.
 *
 * Flow proved here exactly as a player does it in Duel:
 *   A creates a private room -> the server returns a code ->
 *   B joins with that code -> both draft 19-star warbands ->
 *   the server starts the battle -> alternating strikes -> match end.
 *
 * Two fully independent WebSocket clients with distinct player keys; no bot.
 *
 * Usage: npx tsx docs/qa/launch/room-code-proof.ts
 * Writes room-code-proof.json next to this file.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocket } from 'ws'
import { computeAttackPreview, type GameState } from '@iron-parley/engine'
import { CHAMPION_DEFS } from '@iron-parley/content'
import type { ClientMessage, ServerMessage, Side } from '@iron-parley/protocol/pvp'

const HERE = dirname(fileURLToPath(import.meta.url))
const WS_URL = 'ws://127.0.0.1:8791/ws'
const STAMP = Date.now().toString(36)
const KEY_A = `launch-host-${STAMP}`
const KEY_B = `launch-guest-${STAMP}`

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

function stars(team: Array<{ defId: string }>): number {
  return team.reduce((sum, e) => sum + (CHAMPION_DEFS.find((d) => d.id === e.defId)?.star ?? 0), 0)
}

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${message}`)
}

/** One independent client with its own socket, key and message log. */
class Client {
  ws: WebSocket
  key: string
  name: string
  inbox: ServerMessage[] = []
  log: Array<{ at: string; dir: 'in' | 'out'; message: unknown }> = []
  lastState: GameState | null = null
  you: Side | null = null
  opponent = ''
  private waiters: Array<(m: ServerMessage) => boolean> = []

  constructor(key: string, name: string) {
    this.key = key
    this.name = name
    this.ws = new WebSocket(WS_URL)
    this.ws.on('message', (raw: Buffer) => {
      const message = JSON.parse(raw.toString()) as ServerMessage
      this.log.push({ at: new Date().toISOString(), dir: 'in', message })
      if (message.type === 'state' || message.type === 'match-start') this.lastState = message.state
      if (message.type === 'match-start') {
        this.you = message.you
        this.opponent = message.opponent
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

  async open(): Promise<void> {
    await new Promise<void>((res, rej) => {
      this.ws.once('open', () => res())
      this.ws.once('error', rej)
    })
    this.send({ type: 'hello', playerKey: this.key, name: this.name })
    await this.waitFor('welcome')
  }

  send(message: ClientMessage): void {
    this.log.push({ at: new Date().toISOString(), dir: 'out', message })
    this.ws.send(JSON.stringify(message))
  }

  waitFor<T extends ServerMessage['type']>(
    type: T,
    timeoutMs = 10000,
  ): Promise<Extract<ServerMessage, { type: T }>> {
    type Message = Extract<ServerMessage, { type: T }>
    const index = this.inbox.findIndex((m) => m.type === type)
    if (index >= 0) return Promise.resolve(this.inbox.splice(index, 1)[0] as Message)
    return new Promise<Message>((res, rej) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== check)
        rej(new Error(`${this.name}: timeout waiting for ${type}; inbox=${JSON.stringify(this.inbox.map((m) => m.type))}`))
      }, timeoutMs)
      const check = (message: ServerMessage) => {
        if (message.type !== type) return false
        clearTimeout(timer)
        res(message as Message)
        return true
      }
      this.waiters.push(check)
    })
  }

  async waitForRoom(seats: number): Promise<Extract<ServerMessage, { type: 'room' }>> {
    for (;;) {
      const room = await this.waitFor('room')
      if (room.players.length === seats) return room
    }
  }

  close(): void {
    this.ws.close()
  }
}

const strikes: Array<Record<string, unknown>> = []

async function playStrike(actor: Client, other: Client, state: GameState, label: string): Promise<void> {
  const side = actor.you!
  assert(state.activePlayer === side, `${label}: expected ${side} to be active, was ${state.activePlayer}`)
  const foe: Side = side === 'p1' ? 'p2' : 'p1'
  const attacker = state[side]
    .map((c, index) => ({ c, index }))
    .filter(({ c }) => c.alive && !c.winded)
    .sort((a, b) => b.c.atk - a.c.atk)[0]?.c
  assert(attacker, `${label}: no ready attacker for ${side}`)
  const target = state[foe]
    .map((c, index) => ({ c, index }))
    .filter(({ c }) => c.alive)
    .sort((a, b) => b.c.hp - a.c.hp)[0]
  assert(target, `${label}: no living target`)
  const preview = computeAttackPreview(state, attacker.col, target.c.col)
  assert(preview.valid, `${label}: preview invalid: ${preview.reason}`)
  const hpBefore = target.c.hp

  actor.send({ type: 'strike', attackerCol: attacker.col, targetCol: target.c.col })
  const actorState = (await actor.waitFor('state')).state
  const otherState = (await other.waitFor('state')).state
  const hpAfter = actorState[foe][target.index].hp
  const applied = hpBefore - hpAfter
  const record = {
    strike: strikes.length + 1,
    actor: actor.name,
    turn: state.turn,
    attacker: attacker.name,
    attackerCol: attacker.col,
    target: target.c.name,
    targetCol: target.c.col,
    hpBefore,
    preview: preview.damage,
    hpAfter,
    applied,
    previewMatchesApplied: preview.damage === applied,
    bothClientsAgree: JSON.stringify(actorState[foe]) === JSON.stringify(otherState[foe]),
  }
  strikes.push(record)
  console.log(
    `[strike ${record.strike}] ${actor.name} (${side}) turn ${record.turn}: ${record.attacker} c${record.attackerCol} -> ${record.target} c${record.targetCol} | HP ${hpBefore} -> ${hpAfter} (applied ${applied}) | preview ${preview.damage} | match=${record.previewMatchesApplied}`,
  )
  assert(record.previewMatchesApplied, `${label}: preview ${preview.damage} != applied ${applied}`)
  assert(record.bothClientsAgree, `${label}: clients disagree`)
}

async function main(): Promise<void> {
  mkdirSync(HERE, { recursive: true })
  const summary: Record<string, unknown> = {
    startedAt: new Date().toISOString(),
    backend: WS_URL,
    players: { A: { key: KEY_A, name: 'Host Human' }, B: { key: KEY_B, name: 'Guest Human' } },
    steps: [] as string[],
  }
  const steps = summary.steps as string[]

  const A = new Client(KEY_A, 'Host Human')
  const B = new Client(KEY_B, 'Guest Human')
  await Promise.all([A.open(), B.open()])
  steps.push('two humans connected to the PvP hub')

  // 1. Host creates a private room and the server hands out a code.
  A.send({ type: 'create-room', arena: 'salt-throne' })
  const roomA = await A.waitForRoom(1)
  const code = roomA.code
  assert(code && code.length >= 4, `expected a room code, got ${code}`)
  assert(roomA.status === 'waiting', `expected a waiting room, got ${roomA.status}`)
  steps.push(`host created private room ${code} (status ${roomA.status})`)
  console.log(`[room] host created private room code ${code}`)

  // 2. Guest joins with the code only.
  B.send({ type: 'join-room', code })
  const roomB = await B.waitForRoom(2)
  const roomA2 = await A.waitForRoom(2)
  assert(roomB.code === code && roomA2.code === code, 'both players must be in the same coded room')
  assert(!roomB.players.some((p) => /bot/i.test(p.name)), 'no bot may fill a private room')
  steps.push(`guest joined with code ${code}; 2 human seats`)
  console.log(`[room] guest joined ${code}; seats=${JSON.stringify(roomB.players)}`)

  // 3. Draft.
  await Promise.all([A.waitFor('draft-start'), B.waitFor('draft-start')])
  steps.push('both received draft-start')
  A.send({ type: 'draft', champions: TEAM_A, unlocked: TEAM_A.map((c) => c.defId) })
  B.send({ type: 'draft', champions: TEAM_B, unlocked: TEAM_B.map((c) => c.defId) })
  const startA = await A.waitFor('match-start')
  const startB = await B.waitFor('match-start')
  assert(startA.opponent === 'Guest Human' && startB.opponent === 'Host Human', 'humans must face each other')
  assert(stars(TEAM_A) <= 19 && stars(TEAM_B) <= 19, 'drafts must respect the 19-star cap')
  steps.push(`battle started: ${startA.you} vs ${startA.opponent}`)
  console.log(`[battle] ${A.name}=${startA.you} vs ${startA.opponent}; ${B.name}=${startB.you} vs ${startB.opponent}`)

  // 4. Battle: alternate real strikes through the authoritative server.
  for (let i = 0; i < 4; i += 1) {
    const state = A.lastState!
    const actor = state.activePlayer === A.you ? A : B
    const other = actor === A ? B : A
    await playStrike(actor, other, state, `round ${i + 1}`)
  }

  // 5. End the match cleanly.
  const active = A.lastState!.activePlayer === A.you ? A : B
  active.send({ type: 'concede' })
  const endA = await A.waitFor('match-end')
  const endB = await B.waitFor('match-end')
  assert(endA.winner === endB.winner, 'both clients must agree on the winner')
  const historyA = await A.waitFor('history')
  await B.waitFor('history')
  steps.push(`match ended: winner=${endA.winner} reason=${endA.reason}; history events=${historyA.events.length}`)
  console.log(`[match-end] winner=${endA.winner} reason=${endA.reason} history=${historyA.events.length}`)

  summary.roomCode = code
  summary.strikes = strikes
  summary.result = {
    winner: endA.winner,
    reason: endA.reason,
    historyEvents: historyA.events.length,
    ranked: startA.ranked,
  }
  summary.finishedAt = new Date().toISOString()
  summary.pass = true
  writeFileSync(resolve(HERE, 'room-code-proof.json'), JSON.stringify(summary, null, 2))
  writeFileSync(
    resolve(HERE, 'room-code-proof-logs.json'),
    JSON.stringify({ A: A.log, B: B.log }, null, 2),
  )
  console.log(`[done] room-code flow passed; wrote room-code-proof.json`)
  A.close()
  B.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
