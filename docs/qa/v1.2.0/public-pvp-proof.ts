/**
 * v1.2.0 public PvP proof - two independent humans, no bot seat.
 *
 * Usage:
 *   npx tsx docs/qa/v1.2.0/public-pvp-proof.ts wss://iron-parley-server.onrender.com/ws
 *   npx tsx docs/qa/v1.2.0/public-pvp-proof.ts ws://127.0.0.1:8791/ws
 *
 * Proves: private room by code, two human seats, legal 19-star drafts, and at
 * least three strikes each way where the exact client preview equals the HP
 * the authoritative server actually removed. Writes public-pvp-proof.json.
 */

import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
import { computeAttackPreview, type GameState } from '@iron-parley/engine'
import { CHAMPION_DEFS } from '@iron-parley/content'
import type { ClientMessage, ServerMessage, Side } from '@iron-parley/protocol/pvp'

const HERE = dirname(fileURLToPath(import.meta.url))
const WS_URL = process.argv[2] ?? 'ws://127.0.0.1:8791/ws'
const STAMP = Date.now().toString(36)
const KEY_A = `v120-host-${STAMP}`
const KEY_B = `v120-guest-${STAMP}`

/** Exactly 19 stars each (3+4+4+3+5), five distinct champions. */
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

class Client {
  ws: WebSocket
  inbox: ServerMessage[] = []
  lastState: GameState | null = null
  you: Side | null = null
  opponent = ''
  private waiters: Array<(m: ServerMessage) => boolean> = []

  constructor(
    readonly key: string,
    readonly name: string,
  ) {
    this.ws = new WebSocket(WS_URL, { handshakeTimeout: 120_000 })
    this.ws.on('message', (raw: Buffer) => {
      const message = JSON.parse(raw.toString()) as ServerMessage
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
    await this.waitFor('welcome', 120_000)
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message))
  }

  waitFor<T extends ServerMessage['type']>(
    type: T,
    timeoutMs = 60_000,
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

interface StrikeRecord {
  strike: number
  actor: string
  side: Side
  turn: number
  attacker: string
  attackerCol: number
  target: string
  targetCol: number
  hpBefore: number
  preview: number
  hpAfter: number
  applied: number
  previewMatchesApplied: boolean
  bothClientsAgree: boolean
}

const strikes: StrikeRecord[] = []

/** Pick an attacker/target pair whose preview is valid and non-lethal. */
function chooseStrike(state: GameState, side: Side): { attackerCol: number; targetCol: number; preview: number } {
  const foe: Side = side === 'p1' ? 'p2' : 'p1'
  const attackers = state[side].filter((c) => c.alive && !c.winded)
  const targets = state[foe].filter((c) => c.alive)
  let best: { attackerCol: number; targetCol: number; preview: number } | null = null
  for (const attacker of attackers) {
    for (const target of targets) {
      const preview = computeAttackPreview(state, attacker.col, target.col)
      if (!preview.valid || preview.targetDies) continue
      if (!best || preview.damage > best.preview) {
        best = { attackerCol: attacker.col, targetCol: target.col, preview: preview.damage }
      }
    }
  }
  if (!best) throw new Error('No non-lethal legal strike available')
  return best
}

async function playStrike(actor: Client, other: Client, label: string): Promise<void> {
  const state = actor.lastState!
  const side = actor.you!
  assert(state.activePlayer === side, `${label}: expected ${side} active, was ${state.activePlayer}`)
  const foe: Side = side === 'p1' ? 'p2' : 'p1'
  const { attackerCol, targetCol, preview } = chooseStrike(state, side)
  const attacker = state[side].find((c) => c.col === attackerCol)!
  const target = state[foe].find((c) => c.col === targetCol)!
  const hpBefore = target.hp

  actor.send({ type: 'strike', attackerCol, targetCol })
  const [actorState, otherState] = await Promise.all([
    actor.waitFor('state'),
    other.waitFor('state'),
  ])
  const hpAfter = actorState.state[foe].find((c) => c.col === targetCol)!.hp
  const applied = hpBefore - hpAfter
  const record: StrikeRecord = {
    strike: strikes.length + 1,
    actor: actor.name,
    side,
    turn: state.turn,
    attacker: attacker.name,
    attackerCol,
    target: target.name,
    targetCol,
    hpBefore,
    preview,
    hpAfter,
    applied,
    previewMatchesApplied: preview === applied,
    bothClientsAgree:
      JSON.stringify(actorState.state[foe]) === JSON.stringify(otherState.state[foe]) &&
      JSON.stringify(actorState.state[side]) === JSON.stringify(otherState.state[side]),
  }
  strikes.push(record)
  console.log(
    `[strike ${record.strike}] ${record.actor} (${side}) turn ${record.turn}: ${record.attacker} c${attackerCol} -> ${record.target} c${targetCol} | HP ${hpBefore} -> ${hpAfter} (applied ${applied}) | preview ${preview} | match=${record.previewMatchesApplied}`,
  )
  assert(record.previewMatchesApplied, `${label}: preview ${preview} != applied ${applied}`)
  assert(record.bothClientsAgree, `${label}: clients disagree on state`)
}

async function main(): Promise<void> {
  console.log(`v1.2.0 PvP proof against ${WS_URL}`)
  assert(stars(TEAM_A) === 19, `team A must be exactly 19 stars, is ${stars(TEAM_A)}`)
  assert(stars(TEAM_B) === 19, `team B must be exactly 19 stars, is ${stars(TEAM_B)}`)

  const summary: Record<string, unknown> = {
    startedAt: new Date().toISOString(),
    backend: WS_URL,
    players: { A: { key: KEY_A, name: 'Host Human' }, B: { key: KEY_B, name: 'Guest Human' } },
    teams: { A: { picks: TEAM_A, stars: stars(TEAM_A) }, B: { picks: TEAM_B, stars: stars(TEAM_B) } },
    steps: [] as string[],
  }
  const steps = summary.steps as string[]

  const A = new Client(KEY_A, 'Host Human')
  const B = new Client(KEY_B, 'Guest Human')
  try {
    await Promise.all([A.open(), B.open()])
    steps.push('two independent human clients connected (no bot)')

    A.send({ type: 'create-room', arena: 'salt-throne' })
    const roomA = await A.waitForRoom(1)
    const code = roomA.code
    assert(code && code.length >= 4, `expected a room code, got ${code}`)
    console.log(`[room] host created private room ${code}`)

    B.send({ type: 'join-room', code })
    const roomB = await B.waitForRoom(2)
    const roomA2 = await A.waitForRoom(2)
    assert(roomB.code === code && roomA2.code === code, 'both players must be in the same room')
    assert(!roomB.players.some((p) => /bot/i.test(p.name)), 'no bot may fill a private room')
    steps.push(`guest joined ${code}; two human seats, no bot`)

    await Promise.all([A.waitFor('draft-start'), B.waitFor('draft-start')])
    A.send({ type: 'draft', champions: TEAM_A, unlocked: TEAM_A.map((c) => c.defId) })
    B.send({ type: 'draft', champions: TEAM_B, unlocked: TEAM_B.map((c) => c.defId) })
    const startA = await A.waitFor('match-start')
    const startB = await B.waitFor('match-start')
    assert(startA.opponent === 'Guest Human' && startB.opponent === 'Host Human', 'humans must face each other')
    steps.push(`match started: ${startA.you} vs ${startA.opponent}; 19-star drafts accepted`)
    console.log(`[battle] A=${startA.you} B=${startB.you}, both teams 19 stars`)

    // Six strikes: three each way, alternating with the server's turn order.
    for (let i = 0; i < 6; i += 1) {
      const state = A.lastState!
      const actor = state.activePlayer === A.you ? A : B
      const other = actor === A ? B : A
      await playStrike(actor, other, `strike ${i + 1}`)
    }
    const perSide = {
      p1: strikes.filter((s) => s.side === 'p1').length,
      p2: strikes.filter((s) => s.side === 'p2').length,
    }
    assert(perSide.p1 >= 3 && perSide.p2 >= 3, `expected 3+ strikes each way, got ${JSON.stringify(perSide)}`)
    steps.push(`six strikes (${perSide.p1} from p1, ${perSide.p2} from p2), every preview matched applied HP`)

    const active = A.lastState!.activePlayer === A.you ? A : B
    active.send({ type: 'concede' })
    const endA = await A.waitFor('match-end')
    const endB = await B.waitFor('match-end')
    assert(endA.winner === endB.winner, 'both clients must agree on the winner')
    await A.waitFor('history')
    await B.waitFor('history')
    steps.push(`match ended cleanly: winner=${endA.winner}, reason=${endA.reason}`)

    summary.roomCode = code
    summary.strikes = strikes
    summary.perSide = perSide
    summary.result = { winner: endA.winner, reason: endA.reason }
    summary.finishedAt = new Date().toISOString()
    summary.pass = true
    writeFileSync(resolve(HERE, 'public-pvp-proof.json'), JSON.stringify(summary, null, 2))
    console.log(`\nPROOF OK - room ${code}; ${strikes.length} strikes; wrote public-pvp-proof.json`)
  } finally {
    A.close()
    B.close()
  }
}

main().catch((err) => {
  console.error('PROOF FAILED:', err instanceof Error ? err.message : err)
  process.exit(1)
})
