/**
 * Champion balance simulation.
 * Plays AI-vs-AI matches with random legal warbands and reports per-champion
 * win rates. Pure engine + content; no server needed.
 *
 * Usage: npx tsx scripts/simulate-balance.ts 500
 */

import {
  beginTurn,
  chooseAIMove,
  createInitialState,
  executeParleyGuarded,
  executeParleySwap,
  passTurn,
  resolveAttack,
} from '@iron-parley/engine'
import { enemyWarband } from '@iron-parley/content'

const MATCHES = Number(process.argv[2] ?? 500)
const stats = new Map<string, { games: number; wins: number }>()
let decided = 0
let turnsTotal = 0

for (let i = 0; i < MATCHES; i += 1) {
  let state = createInitialState(enemyWarband(), enemyWarband())
  let guard = 0

  while (!state.gameOver && guard < 300) {
    const move = chooseAIMove(state, 'calamity')
    if (move.kind === 'attack' && move.attackerCol != null && move.targetCol != null) {
      const { result, newState } = resolveAttack(state, move.attackerCol, move.targetCol)
      state = result.valid ? beginTurn(newState).state : beginTurn(passTurn(state)).state
    } else if (move.kind === 'parleyGuarded' && move.col != null) {
      const res = executeParleyGuarded(state, move.col)
      state = res.valid ? res.state : beginTurn(passTurn(state)).state
    } else if (move.kind === 'parleySwap' && move.colA != null && move.colB != null) {
      const res = executeParleySwap(state, move.colA, move.colB)
      state = res.valid ? res.state : beginTurn(passTurn(state)).state
    } else {
      state = beginTurn(passTurn(state)).state
    }
    guard += 1
  }

  turnsTotal += state.turn
  if (!state.winner) continue
  decided += 1
  for (const side of ['p1', 'p2'] as const) {
    for (const champ of state[side]) {
      const entry = stats.get(champ.id) ?? { games: 0, wins: 0 }
      entry.games += 1
      if (side === state.winner) entry.wins += 1
      stats.set(champ.id, entry)
    }
  }
}

const rows = [...stats.entries()]
  .map(([id, s]) => ({ champion: id, games: s.games, winRate: Math.round((s.wins / s.games) * 100) }))
  .sort((a, b) => b.winRate - a.winRate)

console.log(`matches: ${MATCHES} · decided: ${decided} · avg turns: ${(turnsTotal / MATCHES).toFixed(1)}`)
console.log('highest win rates')
for (const r of rows.slice(0, 8)) console.log(`  ${r.winRate}%  ${r.champion} (${r.games})`)
console.log('lowest win rates')
for (const r of rows.slice(-8)) console.log(`  ${r.winRate}%  ${r.champion} (${r.games})`)
