import type {
  AttackPreview,
  Champion,
  GameState,
} from './types'
import { computeAttackPreview } from './combatEngine'
import { findChampionAt, getPlayerChampions } from './attackMath'

/** A candidate move the AI can make. */
export interface AIMove {
  kind: 'attack' | 'parleySwap' | 'parleyGuarded'
  attackerCol?: number
  targetCol?: number
  colA?: number
  colB?: number
  col?: number
  score: number
}

export type AIDifficulty = 'levy' | 'sworn' | 'calamity'

export const AI_DIFFICULTIES: Array<{
  id: AIDifficulty
  name: string
  text: string
}> = [
  { id: 'levy', name: 'Levy Bot', text: 'Takes a legal move without weighing it.' },
  { id: 'sworn', name: 'Sworn Bot', text: 'Values kills, damage and wounded targets.' },
  {
    id: 'calamity',
    name: 'Calamity Bot',
    text: 'Hunts lethal lines, respects Guarded and values real threats.',
  },
]

/**
 * Evaluate every legal attack and parley, then choose by difficulty.
 * levy: a legal move with no evaluation
 * sworn: the classic weighted choice
 * calamity: sharper targeting (lethal, Guarded, overkill, threat value)
 */
export function chooseAIMove(state: GameState, difficulty: AIDifficulty = 'sworn'): AIMove {
  const ai = state.activePlayer
  const moves: AIMove[] = []

  if (state.parleyAvailable && !state.parleyUsed) {
    moves.push(...evaluateParley(state, difficulty))
  }

  const myChamps = getPlayerChampions(state, ai).filter((c) => c.alive && !c.winded)
  for (const attacker of myChamps) {
    for (let col = 0; col <= 4; col += 1) {
      const target = findChampionAt(state, ai === 'p1' ? 'p2' : 'p1', col)
      if (!target) continue
      const preview = computeAttackPreview(state, attacker.col, col)
      if (!preview.valid) continue
      moves.push({
        kind: 'attack',
        attackerCol: attacker.col,
        targetCol: col,
        score: scoreAttack(attacker, target, preview, difficulty),
      })
    }
  }

  if (moves.length === 0) return { kind: 'attack', score: 0 }

  if (difficulty === 'levy') {
    // Deterministic, deliberately unoptimized: cycles through legal moves.
    return moves[(state.turn * 7) % moves.length]
  }

  moves.sort((a, b) => b.score - a.score)
  return moves[0]
}

function evaluateParley(state: GameState, difficulty: AIDifficulty): AIMove[] {
  const ai = state.activePlayer
  const moves: AIMove[] = []
  const champs = getPlayerChampions(state, ai).filter((c) => c.alive)

  for (let a = 0; a <= 4; a += 1) {
    for (let b = 0; b <= 4; b += 1) {
      if (a === b) continue
      const ca = champs.find((c) => c.col === a)
      const cb = champs.find((c) => c.col === b)
      if (!ca || !cb) continue
      moves.push({ kind: 'parleySwap', colA: a, colB: b, score: 25 })
    }
  }

  if (champs.length > 0) {
    const alive = [...champs].sort((x, y) => x.hp - y.hp)
    moves.push({
      kind: 'parleyGuarded',
      col: alive[0].col,
      score: difficulty === 'calamity' ? 38 : 30,
    })
  }

  return moves
}

function scoreAttack(
  attacker: Champion,
  target: Champion,
  preview: AttackPreview,
  difficulty: AIDifficulty,
): number {
  let score = 0

  if (preview.targetDies) {
    score += 200
    score += target.star * 40
  }

  score += preview.damage * 10
  if (target.exposed) score += 15
  score += (target.maxHp - target.hp) * 2
  if (attacker.hp <= 4) score -= 10
  if (attacker.star === 5) score -= 5

  if (difficulty === 'calamity') {
    // Guarded halves the hit: only worth it for a kill.
    if (target.guarded && !preview.targetDies) score -= 35
    // Overkill is wasted damage.
    score -= Math.max(0, preview.damage - target.hp) * 3
    // Remove dangerous enemies first.
    score += target.atk * 5
    if (preview.targetDies) score += target.atk * 6
    // Do not trade a low-HP striker into a counter that kills it.
    if (attacker.hp <= target.atk + 2 && !preview.targetDies) score -= 20
    // Prefer a direct clash when it is close: no flank-cover tax.
    if (attacker.col === target.col) score += 8
  }

  return score
}

/** Get a readable description of the chosen move. */
export function describeMove(move: AIMove): string {
  switch (move.kind) {
    case 'parleySwap':
      return `Parley: swap columns ${move.colA} and ${move.colB}.`
    case 'parleyGuarded':
      return `Parley: grant Guarded to column ${move.col}.`
    case 'attack':
      return `Attack column ${move.targetCol} with column ${move.attackerCol}.`
    default:
      return 'No move.'
  }
}
