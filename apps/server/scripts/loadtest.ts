/**
 * Load test: N simulated PvP matches over real WebSockets.
 * Each pair queues, drafts, trades strikes, then concedes.
 *
 * Usage: npm --workspace @iron-parley/server run loadtest -- 100 10
 *        (matches, wave size)   LOADTEST_URL=ws://127.0.0.1:8791/ws
 */

import { WebSocket } from 'ws'

const URL = process.env.LOADTEST_URL ?? 'ws://127.0.0.1:8791/ws'
const MATCHES = Number(process.argv[2] ?? 100)
const WAVE = Number(process.argv[3] ?? 10)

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

type Message = Record<string, unknown> & { type: string }

class Client {
  ws: WebSocket
  key: string
  name: string
  inbox: Message[] = []
  waiters: Array<(m: Message) => boolean> = []

  constructor(key: string, name: string) {
    this.key = key
    this.name = name
    this.ws = new WebSocket(URL)
    this.ws.on('message', (raw: Buffer) => {
      const message = JSON.parse(raw.toString()) as Message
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
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve())
      this.ws.once('error', reject)
    })
    this.send({ type: 'hello', playerKey: this.key, name: this.name })
    await this.waitFor('welcome')
  }

  send(message: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(message))
  }

  waitFor(type: string, timeoutMs = 25000): Promise<Message> {
    const idx = this.inbox.findIndex((m) => m.type === type)
    if (idx >= 0) return Promise.resolve(this.inbox.splice(idx, 1)[0])
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== check)
        reject(new Error(`${this.name}: timeout waiting for ${type}`))
      }, timeoutMs)
      const check = (message: Message) => {
        if (message.type !== type) return false
        clearTimeout(timer)
        resolve(message)
        return true
      }
      this.waiters.push(check)
    })
  }

  close(): void {
    this.ws.close()
  }
}

interface MatchStats {
  ms: number
  strikes: number
}

async function runMatch(index: number): Promise<MatchStats> {
  const started = Date.now()
  const stamp = `${Date.now()}-${index}`
  const a = new Client(`load-a-${stamp}`, 'Load A')
  const b = new Client(`load-b-${stamp}`, 'Load B')
  await Promise.all([a.open(), b.open()])

  a.send({ type: 'create-room' })
  const room = await a.waitFor('room')
  b.send({ type: 'join-room', code: room.code as string })
  await b.waitFor('room')
  await Promise.all([a.waitFor('draft-start'), b.waitFor('draft-start')])

  a.send({ type: 'draft', champions: TEAM_A })
  b.send({ type: 'draft', champions: TEAM_B })
  const startA = await a.waitFor('match-start')
  const startB = await b.waitFor('match-start')

  let stateA = startA.state as Record<string, unknown> & {
    activePlayer: string
    gameOver: boolean
    p1: Array<{ col: number; alive: boolean; winded: boolean }>
    p2: Array<{ col: number; alive: boolean; winded: boolean }>
  }
  let strikes = 0

  for (let i = 0; i < 3 && !stateA.gameOver; i += 1) {
    const youA = startA.you as string
    const youB = startB.you as string
    const activeA = stateA.activePlayer === youA
    const mover = activeA ? a : b
    const side = activeA ? youA : youB
    const mine = stateA[side as 'p1' | 'p2']
    const theirs = stateA[side === 'p1' ? 'p2' : 'p1']
    const attacker = mine.find((c) => c.alive && !c.winded)
    const target = theirs.find((c) => c.alive)
    if (!attacker || !target) break
    mover.send({ type: 'strike', attackerCol: attacker.col, targetCol: target.col })
    const [nextA] = await Promise.all([a.waitFor('state'), b.waitFor('state')])
    stateA = nextA.state as typeof stateA
    strikes += 1
  }

  if (!stateA.gameOver) a.send({ type: 'concede' })
  await a.waitFor('match-end', 20000).catch(() => null)
  a.close()
  b.close()
  return { ms: Date.now() - started, strikes }
}

async function main(): Promise<void> {
  const results: MatchStats[] = []
  const failures: string[] = []
  for (let done = 0; done < MATCHES; done += WAVE) {
    const batch = Array.from(
      { length: Math.min(WAVE, MATCHES - done) },
      (_, i) => runMatch(done + i),
    )
    const settled = await Promise.allSettled(batch)
    for (const result of settled) {
      if (result.status === 'fulfilled') results.push(result.value)
      else failures.push(String(result.reason))
    }
    console.log(`load: ${Math.min(done + WAVE, MATCHES)}/${MATCHES} matches`)
  }

  const times = results.map((r) => r.ms).sort((x, y) => x - y)
  const avg = times.length ? Math.round(times.reduce((s, n) => s + n, 0) / times.length) : 0
  const p95 = times.length ? times[Math.floor(times.length * 0.95) - 1] ?? times[times.length - 1] : 0
  console.log(
    JSON.stringify(
      {
        matchesRequested: MATCHES,
        matchesCompleted: results.length,
        failures: failures.length,
        strikes: results.reduce((s, r) => s + r.strikes, 0),
        avgMs: avg,
        p95Ms: p95,
        maxMs: times[times.length - 1] ?? 0,
      },
      null,
      2,
    ),
  )
  if (failures.length) {
    console.log('first failures:', failures.slice(0, 3))
    process.exitCode = 1
  }
}

void main()
