/**
 * Bug-sweep smoke: plays a campaign stage, a Salt Road Run engagement and a
 * PvP match to completion through the real shared engine.
 *
 * Usage: npx tsx scripts/smoke-modes.ts
 */

import {
  beginTurn,
  chooseAIMove,
  createInitialState,
  executeParleyGuarded,
  executeParleySwap,
  passTurn,
  resolveAttack,
  type Champion,
} from '@iron-parley/engine'
import { CHAMPION_DEFS, makeChampion, starterTeam } from '@iron-parley/content'
import { getStage, stageEnemyBonus } from '../src/data/campaign'
import { makeRunEnemy } from '../src/data/run'
import { PvpMatch } from '../apps/server/src/pvp/match'

function nextState(state: ReturnType<typeof createInitialState>) {
  const move = chooseAIMove(state, 'sworn')
  if (move.kind === 'attack' && move.attackerCol != null && move.targetCol != null) {
    const { result, newState } = resolveAttack(state, move.attackerCol, move.targetCol)
    return result.valid ? beginTurn(newState).state : beginTurn(passTurn(state)).state
  }
  if (move.kind === 'parleyGuarded' && move.col != null) {
    const res = executeParleyGuarded(state, move.col)
    return res.valid ? res.state : beginTurn(passTurn(state)).state
  }
  if (move.kind === 'parleySwap' && move.colA != null && move.colB != null) {
    const res = executeParleySwap(state, move.colA, move.colB)
    return res.valid ? res.state : beginTurn(passTurn(state)).state
  }
  return beginTurn(passTurn(state)).state
}

function playout(p1: Champion[], p2: Champion[], label: string): void {
  let state = createInitialState(p1, p2)
  let actions = 0
  while (!state.gameOver && actions < 500) {
    state = nextState(state)
    actions += 1
  }
  if (!state.gameOver) throw new Error(`${label}: did not finish within ${actions} actions`)
  console.log(`${label}: winner=${state.winner} turns=${state.turn} actions=${actions}`)
}

// 1. Campaign stage 1, exactly as the client builds it.
const stage = getStage('marches-1')!
const bonus = stageEnemyBonus(stage)
const stageEnemy = stage.enemy.map((id, col) => {
  const def = CHAMPION_DEFS.find((d) => d.id === id)!
  const champ = makeChampion(def, col)
  champ.hp += bonus.hp
  champ.maxHp += bonus.hp
  champ.atk += bonus.atk
  return champ
})
playout(starterTeam(), stageEnemy, 'campaign marches-1')

// 2. Salt Road Run, depth 1.
playout(starterTeam(), makeRunEnemy(1, 424242), 'run depth-1')

// 3. PvP match through the authoritative match class.
const pvp = new PvpMatch(starterTeam(), starterTeam())
let guard = 0
while (!pvp.ended && guard < 500) {
  const move = chooseAIMove(pvp.state, 'calamity')
  if (move.kind === 'attack' && move.attackerCol != null && move.targetCol != null) {
    const res = pvp.strike(pvp.state.activePlayer, move.attackerCol, move.targetCol)
    if (!res.ok) pvp.state = beginTurn(passTurn(pvp.state)).state
  } else if (move.kind === 'parleyGuarded' && move.col != null) {
    pvp.parley(pvp.state.activePlayer, 'guarded', { col: move.col })
  } else if (move.kind === 'parleySwap' && move.colA != null && move.colB != null) {
    pvp.parley(pvp.state.activePlayer, 'swap', { colA: move.colA, colB: move.colB })
  } else {
    pvp.state = beginTurn(passTurn(pvp.state)).state
  }
  guard += 1
}
if (!pvp.ended) throw new Error(`pvp: did not finish within ${guard} actions`)
console.log(`pvp match: winner=${pvp.winner} reason=${pvp.endReason} turns=${pvp.state.turn} actions=${guard}`)
