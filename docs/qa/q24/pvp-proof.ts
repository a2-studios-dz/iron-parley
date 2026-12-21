/**
 * Q24 proof 1 — two-human PvP over the LIVE backend.
 *
 * Two fully independent WebSocket clients (distinct player keys, separate
 * sockets, no bot seat) queue ranked, get matched to each other, draft legal
 * 19-star warbands, trade strikes while each client independently recomputes
 * the exact damage preview with the shared engine and compares it to the HP
 * change the server actually applied, then one disconnects/reconnects
 * mid-match, the match finishes, and both clients' rating + history are read
 * back over HTTP.
 *
 * Usage: npx tsx docs/qa/q24/pvp-proof.ts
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
const API = 'http://127.0.0.1:8791'
const STAMP = Date.now().toString(36)
const KEY_A = `q24-alpha-${STAMP}`
const KEY_B = `q24-beta-${STAMP}`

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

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
  opponentKey = ''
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
        this.opponentKey = message.opponentKey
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
    timeoutMs = 8000,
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

  close(): void {
    this.ws.close()
  }
}

interface StrikeRecord {
  strike: number
  actor: string
  actorSide: Side
  turn: number
  attacker: string
  attackerCol: number
  target: string
  targetCol: number
  targetIndex: number
  hpBefore: number
  previewDamage: number
  hpAfter: number
  appliedDamage: number
  previewMatchesApplied: boolean
  targetDied: boolean
  eventText: string
  opponentSawSameState: boolean
}

const strikes: StrikeRecord[] = []
const checkpoints: Array<Record<string, unknown>> = []

function hpTable(state: GameState): string {
  const row = (side: Side) =>
    state[side]
      .map((c) => `${c.name.split(',')[0]}:${c.hp}/${c.maxHp}${c.alive ? '' : '✝'}`)
      .join(' ')
  return `p1[${row('p1')}] | p2[${row('p2')}]`
}

function sameState(a: GameState, b: GameState): boolean {
  return (
    a.turn === b.turn &&
    a.activePlayer === b.activePlayer &&
    JSON.stringify([a.p1, a.p2]) === JSON.stringify([b.p1, b.p2])
  )
}

/** One real strike, driven by the client whose turn it is. */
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
  assert(target, `${label}: no living target for ${foe}`)

  const preview = computeAttackPreview(state, attacker.col, target.c.col)
  assert(preview.valid, `${label}: preview invalid: ${preview.reason}`)
  const hpBefore = target.c.hp
  const turnBefore = state.turn

  actor.send({ type: 'strike', attackerCol: attacker.col, targetCol: target.c.col })

  const actorState = (await actor.waitFor('state')).state
  const otherState = (await other.waitFor('state')).state

  const hpAfter = actorState[foe][target.index].hp
  const applied = hpBefore - hpAfter
  const record: StrikeRecord = {
    strike: strikes.length + 1,
    actor: actor.name,
    actorSide: side,
    turn: turnBefore,
    attacker: attacker.name,
    attackerCol: attacker.col,
    target: target.c.name,
    targetCol: target.c.col,
    targetIndex: target.index,
    hpBefore,
    previewDamage: preview.damage,
    hpAfter,
    appliedDamage: applied,
    previewMatchesApplied: preview.damage === applied,
    targetDied: !actorState[foe][target.index].alive,
    eventText: (actorState as unknown as { event?: { text?: string } }).event?.text ?? '',
    opponentSawSameState: sameState(actorState, otherState),
  }
  strikes.push(record)
  console.log(
    `[strike ${record.strike}] ${actor.name} (${side}) turn ${turnBefore}: ${record.attacker} col ${record.attackerCol} -> ${record.target} col ${record.targetCol} | HP ${hpBefore} -> ${hpAfter} (applied ${applied}) | preview ${preview.damage} | match=${record.previewMatchesApplied} | bothSawSame=${record.opponentSawSameState}`,
  )
  assert(record.previewMatchesApplied, `${label}: preview ${preview.damage} != applied ${applied}`)
  assert(record.opponentSawSameState, `${label}: the two clients disagree about the state`)
}

async function main(): Promise<void> {
  mkdirSync(HERE, { recursive: true })
  const summary: Record<string, unknown> = {
    startedAt: new Date().toISOString(),
    backend: WS_URL,
    players: { A: { key: KEY_A, name: 'Muse Alpha' }, B: { key: KEY_B, name: 'Muse Beta' } },
    draft: {
      teamA: TEAM_A,
      teamB: TEAM_B,
      starsA: stars(TEAM_A),
      starsB: stars(TEAM_B),
    },
  }

  const A = new Client(KEY_A, 'Muse Alpha')
  const B = new Client(KEY_B, 'Muse Beta')
  await Promise.all([A.open(), B.open()])

  // --- matchmaking: two humans, no bot --------------------------------
  A.send({ type: 'queue', ranked: true })
  await A.waitFor('queue-status')
  B.send({ type: 'queue', ranked: true })

  // The hub broadcasts the room once per seat change; wait for the seated pair.
  const waitForTwoSeats = async (c: Client) => {
    for (;;) {
      const r = await c.waitFor('room')
      if (r.players.length === 2) return r
    }
  }
  const room = await waitForTwoSeats(B)
  const roomOnA = await waitForTwoSeats(A)
  assert(room.code === roomOnA.code, 'both clients must be in the same room')
  assert(room.players.length === 2, `expected 2 seats, got ${room.players.length}`)
  assert(!room.players.some((p) => /bot/i.test(p.name)), 'no bot seat may be present')
  assert(room.ranked, 'the match must be ranked')
  summary.matchmaking = {
    roomCode: room.code,
    ranked: room.ranked,
    arena: room.arena,
    seats: room.players,
    botPresent: room.players.some((p) => /bot/i.test(p.name)),
  }
  console.log(`[matchmaking] room ${room.code} ranked=${room.ranked} seats=${JSON.stringify(room.players)}`)

  await Promise.all([A.waitFor('draft-start'), B.waitFor('draft-start')])

  // --- legal 19-star drafts -------------------------------------------
  assert(stars(TEAM_A) <= 19, 'team A under cap')
  assert(stars(TEAM_B) <= 19, 'team B under cap')
  A.send({ type: 'draft', champions: TEAM_A, unlocked: TEAM_A.map((c) => c.defId) })
  B.send({ type: 'draft', champions: TEAM_B, unlocked: TEAM_B.map((c) => c.defId) })

  const startA = await A.waitFor('match-start')
  const startB = await B.waitFor('match-start')
  assert(startA.opponentKey === KEY_B, 'A must face the human B')
  assert(startB.opponentKey === KEY_A, 'B must face the human A')
  assert(startA.opponent === 'Muse Beta' && startB.opponent === 'Muse Alpha', 'human names')
  summary.match = {
    roomCode: room.code,
    youA: startA.you,
    youB: startB.you,
    opponentA: startA.opponent,
    opponentB: startB.opponent,
    opponentKeyA: startA.opponentKey,
    opponentKeyB: startB.opponentKey,
    ranked: startA.ranked,
    startHp: hpTable(startA.state),
  }
  console.log(`[match-start] A=${startA.you} vs ${startA.opponent}; B=${startB.you} vs ${startB.opponent}`)
  console.log(`[match-start] ${hpTable(startA.state)}`)

  // --- three strikes each way, each verified client-side --------------
  for (let i = 0; i < 6; i += 1) {
    const state = A.lastState!
    const actor = state.activePlayer === A.you ? A : B
    const other = actor === A ? B : A
    await playStrike(actor, other, state, `round ${i + 1}`)
  }
  const perSide = (side: Side) => strikes.filter((s) => s.actorSide === side).length
  assert(perSide('p1') >= 3 && perSide('p2') >= 3, `need 3 strikes per side, got p1=${perSide('p1')} p2=${perSide('p2')}`)
  summary.strikesBeforeReconnect = [...strikes]
  summary.hpAfterSixStrikes = hpTable(A.lastState!)

  // --- disconnect + reconnect mid-match ------------------------------
  const stateBeforeDrop = A.lastState!
  const turnBeforeDrop = stateBeforeDrop.turn
  console.log(`[reconnect] dropping ${B.name}'s socket at turn ${turnBeforeDrop}`)
  B.close()
  const left = await A.waitFor('opponent-left')
  assert(left.graceMs > 0, 'the opponent must get a reconnect grace window')
  checkpoints.push({ step: 'opponent-left', seenBy: A.name, graceMs: left.graceMs, turn: turnBeforeDrop })

  const B2 = new Client(KEY_B, 'Muse Beta')
  await B2.open()
  const back = await A.waitFor('opponent-back')
  assert(back.type === 'opponent-back', 'A must see opponent-back')
  const resync = await B2.waitFor('match-start')
  assert(resync.state.turn === turnBeforeDrop, `reconnect must resume the same turn (${turnBeforeDrop}), got ${resync.state.turn}`)
  assert(sameState(resync.state, stateBeforeDrop), 'reconnect must resume the exact same state')
  B2.you = resync.you
  B2.opponent = resync.opponent
  B2.opponentKey = resync.opponentKey
  B2.lastState = resync.state
  checkpoints.push({
    step: 'reconnected',
    seenBy: B2.name,
    turn: resync.state.turn,
    sameState: true,
    hp: hpTable(resync.state),
  })
  console.log(`[reconnect] resumed turn ${resync.state.turn}: ${hpTable(resync.state)}`)

  // One more real strike after the reconnect proves play continues.
  const actorAfter = A.lastState!.activePlayer === A.you ? A : B2
  const otherAfter = actorAfter === A ? B2 : A
  await playStrike(actorAfter, otherAfter, A.lastState!, 'post-reconnect')

  // --- finish: concede, then both clients get result + history -------
  B2.send({ type: 'concede' })
  const endA = await A.waitFor('match-end')
  const endB = await B2.waitFor('match-end')
  assert(endA.winner === endB.winner, 'both clients must agree on the winner')
  const historyA = await A.waitFor('history')
  const historyB = await B2.waitFor('history')
  const ratingA = await A.waitFor('rating-update')
  const ratingB = await B2.waitFor('rating-update')

  summary.result = {
    winner: endA.winner,
    reason: endA.reason,
    historyEventsA: historyA.events.length,
    historyEventsB: historyB.events.length,
    ratingA: { you: ratingA.you, opponent: ratingA.opponent },
    ratingB: { you: ratingB.you, opponent: ratingB.opponent },
  }
  console.log(`[match-end] winner=${endA.winner} reason=${endA.reason}`)
  console.log(`[rating] A ${ratingA.you.rating} (${ratingA.you.delta >= 0 ? '+' : ''}${ratingA.you.delta}) · B ${ratingB.you.rating} (${ratingB.you.delta >= 0 ? '+' : ''}${ratingB.you.delta})`)

  // --- read the same facts back from the HTTP API ---------------------
  await sleep(600)
  const fetchJson = async (path: string) => (await fetch(`${API}${path}`)).json()
  const profileA = await fetchJson(`/ranked/profile?playerKey=${encodeURIComponent(KEY_A)}`)
  const profileB = await fetchJson(`/ranked/profile?playerKey=${encodeURIComponent(KEY_B)}`)
  let matchesA: { matches: Array<Record<string, unknown>> } = { matches: [] }
  let matchesB: { matches: Array<Record<string, unknown>> } = { matches: [] }
  for (let i = 0; i < 20; i += 1) {
    matchesA = await fetchJson(`/matches?playerKey=${encodeURIComponent(KEY_A)}`)
    matchesB = await fetchJson(`/matches?playerKey=${encodeURIComponent(KEY_B)}`)
    if (matchesA.matches.length && matchesB.matches.length) break
    await sleep(250)
  }
  assert(matchesA.matches.length > 0, 'match history must be recorded for A')
  assert(matchesB.matches.length > 0, 'match history must be recorded for B')
  const matchA = matchesA.matches[0]
  const matchB = matchesB.matches[0]
  const detail = await fetchJson(`/matches/${matchA.id}?playerKey=${encodeURIComponent(KEY_A)}`)
  summary.persisted = {
    profileA,
    profileB,
    matchHistoryA: matchA,
    matchHistoryB: matchB,
    matchDetailEventCount: Array.isArray(detail.match?.events) ? detail.match.events.length : 0,
  }
  console.log(`[history] A: ${JSON.stringify(matchA)}`)
  console.log(`[history] B: ${JSON.stringify(matchB)}`)

  // --- final checks ---------------------------------------------------
  const finalState = A.lastState!
  assert(endA.reason === 'concede', 'the match must have ended')
  assert(historyA.events.length > 2, 'the history must hold the full match')
  assert(strikes.filter((s) => s.actorSide === 'p1').length >= 3, 'p1 three strikes')
  assert(strikes.filter((s) => s.actorSide === 'p2').length >= 3, 'p2 three strikes')
  assert(strikes.every((s) => s.previewMatchesApplied), 'every preview matched the applied HP change')

  A.close()
  B2.close()

  summary.strikes = strikes
  summary.checkpoints = checkpoints
  summary.finalHp = hpTable(finalState)
  summary.clients = {
    A: { key: A.key, you: A.you, messages: A.log.length },
    B: { key: B2.key, you: B2.you, messages: B2.log.length },
  }
  summary.finishedAt = new Date().toISOString()

  writeFileSync(resolve(HERE, 'pvp-proof.json'), JSON.stringify(summary, null, 2))
  writeFileSync(
    resolve(HERE, 'pvp-proof-logs.json'),
    JSON.stringify({ A: A.log, B: B2.log }, null, 2),
  )
  console.log('\nPASS: two-human PvP proof complete. Evidence: docs/qa/q24/pvp-proof.json, pvp-proof-logs.json')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
