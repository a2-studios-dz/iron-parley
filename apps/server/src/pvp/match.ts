/**
 * Authoritative PvP match.
 * Every strike and parley is validated by the shared deterministic engine;
 * the server owns the state and the chess clock.
 */

import {
  beginTurn,
  computeAttackPreview,
  createInitialState,
  executeParleyGuarded,
  executeParleySwap,
  resolveAttack,
  type Champion,
  type GameState,
} from '@iron-parley/engine'
import type { ClockState, ReplayEvent, Side } from '@iron-parley/protocol/pvp'

export const START_CLOCK_MS = 10 * 60 * 1000

export type ActionResult =
  | { ok: true; event: ReplayEvent; damage?: number; expected?: number }
  | { ok: false; reason: string }

export class PvpMatch {
  state: GameState
  clock: ClockState
  lastMoveAt: number
  history: ReplayEvent[]
  ended = false
  winner: Side | null = null
  endReason: 'concede' | 'timeout' | 'defeat' | null = null

  constructor(p1Team: Champion[], p2Team: Champion[], now = Date.now(), startingMs = START_CLOCK_MS) {
    this.state = createInitialState(p1Team, p2Team)
    this.clock = { p1: startingMs, p2: startingMs }
    this.lastMoveAt = now
    this.history = [
      { turn: 1, actor: 'p1', type: 'start', text: 'The warbands deploy.' },
    ]
  }

  private settleClock(now: number): void {
    if (this.ended) return
    const elapsed = Math.max(0, now - this.lastMoveAt)
    const mover = this.state.activePlayer
    this.clock[mover] = Math.max(0, this.clock[mover] - elapsed)
    this.lastMoveAt = now
    if (this.clock[mover] <= 0) {
      this.ended = true
      this.winner = mover === 'p1' ? 'p2' : 'p1'
      this.endReason = 'timeout'
      this.history.push({
        turn: this.state.turn,
        actor: mover,
        type: 'timeout',
        text: `${mover === 'p1' ? 'First' : 'Second'} seat ran out of time.`,
      })
    }
  }

  /** Called by the hub on a timer so roping is punished without a strike. */
  checkClock(now = Date.now()): { timedOut: boolean; winner: Side | null } {
    this.settleClock(now)
    return { timedOut: this.endReason === 'timeout', winner: this.winner }
  }

  strike(player: Side, attackerCol: number, targetCol: number, now = Date.now()): ActionResult {
    if (this.ended) return { ok: false, reason: 'Match is over' }
    if (this.state.activePlayer !== player) return { ok: false, reason: 'Not your turn' }
    this.settleClock(now)
    if (this.ended) return { ok: false, reason: 'Clock expired' }

    const mine = this.state[player]
    const theirs = this.state[player === 'p1' ? 'p2' : 'p1']
    const attacker = mine.find((c) => c.col === attackerCol && c.alive)
    if (!attacker) return { ok: false, reason: 'No living champion in that column' }
    const target = theirs.find((c) => c.col === targetCol && c.alive)
    if (!target) return { ok: false, reason: 'No living target in that column' }

    const preview = computeAttackPreview(this.state, attackerCol, targetCol)
    if (!preview.valid) return { ok: false, reason: preview.reason ?? 'Illegal strike' }

    const { result, newState } = resolveAttack(this.state, attackerCol, targetCol)
    if (!result.valid) return { ok: false, reason: 'Illegal strike' }

    // The client preview and the authoritative result must agree exactly.
    if (preview.damage !== result.damage) {
      return { ok: false, reason: 'Preview mismatch' }
    }

    this.state = beginTurn(newState).state
    const event: ReplayEvent = {
      turn: this.state.turn,
      actor: player,
      type: 'strike',
      text: `${attacker.name} ${
        attackerCol === targetCol ? 'clashes with' : 'strikes'
      } ${target.name} for ${result.damage} damage${result.targetDies ? ' — LETHAL' : ''}.`,
    }
    this.history.push(event)

    if (this.state.gameOver) {
      this.ended = true
      this.winner = this.state.winner
      this.endReason = 'defeat'
    }

    return { ok: true, event, damage: result.damage, expected: preview.damage }
  }

  parley(
    player: Side,
    choice: 'swap' | 'guarded',
    opts: { colA?: number; colB?: number; col?: number },
    now = Date.now(),
  ): ActionResult {
    if (this.ended) return { ok: false, reason: 'Match is over' }
    if (this.state.activePlayer !== player) return { ok: false, reason: 'Not your turn' }
    if (!this.state.parleyAvailable || this.state.parleyUsed) {
      return { ok: false, reason: 'No Opening Parley available' }
    }
    this.settleClock(now)
    if (this.ended) return { ok: false, reason: 'Clock expired' }

    const result =
      choice === 'swap'
        ? executeParleySwap(this.state, opts.colA ?? -1, opts.colB ?? -1)
        : executeParleyGuarded(this.state, opts.col ?? -1)
    if (!result.valid) return { ok: false, reason: result.reason ?? 'Illegal parley' }

    this.state = result.state
    const event: ReplayEvent = {
      turn: this.state.turn,
      actor: player,
      type: 'parley',
      text:
        choice === 'swap'
          ? `Opening Parley: columns ${((opts.colA ?? 0) + 1)} and ${((opts.colB ?? 0) + 1)} swap.`
          : `Opening Parley: Guarded is granted in column ${((opts.col ?? 0) + 1)}.`,
    }
    this.history.push(event)
    return { ok: true, event }
  }

  concede(player: Side): ActionResult {
    if (this.ended) return { ok: false, reason: 'Match is over' }
    this.ended = true
    this.winner = player === 'p1' ? 'p2' : 'p1'
    this.endReason = 'concede'
    const event: ReplayEvent = {
      turn: this.state.turn,
      actor: player,
      type: 'concede',
      text: `${player === 'p1' ? 'First' : 'Second'} seat concedes.`,
    }
    this.history.push(event)
    return { ok: true, event }
  }
}
