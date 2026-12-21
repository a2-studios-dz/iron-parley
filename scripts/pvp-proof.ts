/**
 * Two-client PvP proof over the real WebSocket protocol.
 *
 * Usage: npx tsx scripts/pvp-proof.ts [ws://127.0.0.1:8795/ws]
 *        npx tsx scripts/pvp-proof.ts wss://iron-parley-server.onrender.com/ws
 *
 * Scripted clients (no game UI) but the real server API/WS: hello, private
 * room by code, draft, then one strike from each side. It asserts both
 * clients receive byte-identical state after each strike.
 */

import WebSocket from 'ws'
import { CHAMPION_DEFS } from '@iron-parley/content'

const url = process.argv[2] ?? 'ws://127.0.0.1:8795/ws'

type Msg = Record<string, any>

class Client {
  ws: WebSocket
  msgs: Msg[] = []
  private cursor = 0
  private waiters: Array<{ pred: (m: Msg) => boolean; resolve: (m: Msg) => void }> = []

  constructor(
    readonly label: string,
    readonly playerKey: string,
  ) {
    this.ws = new WebSocket(url)
    this.ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString()) as Msg
      this.msgs.push(m)
      const detail =
        m.type === 'state'
          ? ` turn=${m.state.turn} active=${m.state.activePlayer} ${hpFingerprint(m.state)}`
          : m.type === 'reject' || m.type === 'error'
            ? ` ${m.reason ?? m.message}`
            : ''
      console.log(`[${this.label}] <- ${m.type}${detail}`)
      const i = this.waiters.findIndex((w) => w.pred(m))
      if (i >= 0) {
        const [w] = this.waiters.splice(i, 1)
        w.resolve(m)
      }
    })
  }

  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve())
      this.ws.once('error', reject)
    })
  }

  send(message: Msg): void {
    console.log(`[${this.label}] -> ${message.type}`)
    this.ws.send(JSON.stringify(message))
  }

  waitFor(pred: (m: Msg) => boolean, what: string, timeoutMs = 240_000): Promise<Msg> {
    for (let i = this.cursor; i < this.msgs.length; i++) {
      if (pred(this.msgs[i])) {
        this.cursor = i + 1
        return Promise.resolve(this.msgs[i])
      }
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`[${this.label}] timeout waiting for ${what}`)), timeoutMs)
      this.waiters.push({
        pred,
        resolve: (m) => {
          clearTimeout(timer)
          // Mark everything up to this message as consumed, otherwise the
          // next waitFor would match the same queued message again.
          this.cursor = this.msgs.length
          console.log(`[${this.label}] <- ${m.type}${m.reason ? `: ${m.reason}` : ''}`)
          resolve(m)
        },
      })
    })
  }

  close(): void {
    this.ws.close()
  }
}

/** Five distinct 3-star champions: 15 stars, under the 19 cap. */
function draftTeam(): Array<{ defId: string; col: number }> {
  const picks = CHAMPION_DEFS.filter((d) => d.star === 3).slice(0, 5)
  if (picks.length < 5) throw new Error('roster too small')
  return picks.map((d, col) => ({ defId: d.id, col }))
}

function hpFingerprint(state: any): string {
  const side = (list: any[]) => list.map((c) => `${c.col}:${c.hp}:${c.alive ? 1 : 0}`).join(',')
  return `p1[${side(state.p1)}] p2[${side(state.p2)}]`
}

function strikeFor(state: any, side: 'p1' | 'p2'): { attackerCol: number; targetCol: number } {
  const mine = state[side] as any[]
  const theirs = state[side === 'p1' ? 'p2' : 'p1'] as any[]
  const attacker = mine.find((c) => c.alive)
  if (!attacker) throw new Error('no living attacker')
  const target =
    theirs.find((c) => c.alive && c.col === attacker.col) ?? theirs.find((c) => c.alive)
  if (!target) throw new Error('no living target')
  return { attackerCol: attacker.col, targetCol: target.col }
}

async function main(): Promise<void> {
  console.log(`PvP proof against ${url}`)
  // Unique keys per run: a reused key reconnects to the previous room.
  const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const a = new Client('A', `proof-a-${runId}`)
  const b = new Client('B', `proof-b-${runId}`)
  try {
    await Promise.all([a.open(), b.open()])
    a.send({ type: 'hello', playerKey: a.playerKey, name: 'Proof A' })
    b.send({ type: 'hello', playerKey: b.playerKey, name: 'Proof B' })
    await Promise.all([a.waitFor((m) => m.type === 'welcome', 'welcome A'), b.waitFor((m) => m.type === 'welcome', 'welcome B')])

    a.send({ type: 'create-room' })
    const room = await a.waitFor((m) => m.type === 'room', 'room created')
    const code: string = room.code
    console.log(`room code: ${code}`)

    b.send({ type: 'join-room', code })
    await Promise.all([
      a.waitFor((m) => m.type === 'draft-start', 'draft start A'),
      b.waitFor((m) => m.type === 'draft-start', 'draft start B'),
    ])

    const team = draftTeam()
    a.send({ type: 'draft', champions: team })
    b.send({ type: 'draft', champions: team })

    const [startA, startB] = await Promise.all([
      a.waitFor((m) => m.type === 'match-start', 'match start A'),
      b.waitFor((m) => m.type === 'match-start', 'match start B'),
    ])
    let state = startA.state
    console.log(`match started: A=${startA.you}, B=${startB.you}, active=${state.activePlayer}`)
    console.log(`initial  ${hpFingerprint(state)}`)

    const clients = { p1: startA.you === 'p1' ? a : b, p2: startA.you === 'p2' ? a : b } as const
    const strikeResults: string[] = []

    for (const side of ['p1', 'p2'] as const) {
      const mover = clients[side]
      if (state.activePlayer !== side) throw new Error(`expected ${side} to be active, got ${state.activePlayer}`)
      const { attackerCol, targetCol } = strikeFor(state, side)
      const before = hpFingerprint(state)
      mover.send({ type: 'strike', attackerCol, targetCol })
      const [seenA, seenB] = await Promise.all([
        a.waitFor((m) => m.type === 'state', 'state A'),
        b.waitFor((m) => m.type === 'state', 'state B'),
      ])
      const fpA = hpFingerprint(seenA.state)
      const fpB = hpFingerprint(seenB.state)
      if (fpA !== fpB) throw new Error(`clients disagree after ${side} strike: A=${fpA} B=${fpB}`)
      state = seenA.state
      strikeResults.push(
        `${side} struck col ${attackerCol} -> col ${targetCol} (${seenA.event?.text ?? 'no event'})`,
      )
      console.log(`after ${side}: ${fpA}`)
      console.log(`  before: ${before}`)
      if (before === fpA) throw new Error(`no HP change after ${side} strike`)
    }

    console.log('\nPROOF OK')
    console.log(`room ${code}, both clients saw identical state after each strike`)
    for (const line of strikeResults) console.log(`- ${line}`)
  } finally {
    a.close()
    b.close()
  }
}

main().catch((err) => {
  console.error('PROOF FAILED:', err instanceof Error ? err.message : err)
  process.exit(1)
})
