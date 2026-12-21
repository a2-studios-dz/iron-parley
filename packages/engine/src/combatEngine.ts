import type {
  AttackPreview,
  AttackResult,
  Champion,
  GameState,
  PlayerId,
  Status,
} from './types'
import {
  computeAttackDamage,
  countLiving,
  findChampionAt,
  getPlayerChampions,
  opponentOf,
  totalStars,
} from './attackMath'

/** Create a fresh game state from two deployed teams. */
export function createInitialState(
  p1: Champion[],
  p2: Champion[],
): GameState {
  return {
    turn: 1,
    activePlayer: 'p1',
    p1: [...p1].map(copyChampion),
    p2: [...p2].map(copyChampion),
    graves: [],
    gameOver: false,
    winner: null,
    parleyAvailable: false,
    parleyUsed: false,
  }
}

function copyChampion(c: Champion): Champion {
  return { ...c }
}

/** Validate a full team before deployment: 5 champions, columns 0-4, max 19 stars. */
export function validateTeam(champions: Champion[]): {
  valid: boolean
  reason?: string
} {
  if (champions.length !== 5) {
    return { valid: false, reason: 'Team must have exactly 5 champions' }
  }
  const cols = champions.map((c) => c.col)
  const uniqueCols = new Set(cols)
  if (uniqueCols.size !== 5) {
    return { valid: false, reason: 'Each champion must occupy a unique column' }
  }
  for (const c of champions) {
    if (c.col < 0 || c.col > 4) {
      return { valid: false, reason: 'Columns must be 0-4' }
    }
    c.alive = true
    c.exposed = false
    c.winded = false
    c.guarded = false
  }
  const stars = totalStars(
    { p1: champions, p2: [] } as unknown as GameState,
    'p1',
  )
  if (stars > 19) {
    return { valid: false, reason: 'Total stars must not exceed 19' }
  }
  return { valid: true }
}

/**
 * Preview what would happen if activePlayer's champion at col attacks target.
 * Does NOT mutate state. Uses the same math as resolveAttack.
 */
export function computeAttackPreview(
  state: GameState,
  attackerCol: number,
  targetCol: number,
): AttackPreview {
  const active = state.activePlayer
  const opp = opponentOf(active)

  const attacker = findChampionAt(state, active, attackerCol)
  if (!attacker) {
    return invalidPreview('No champion at attacker column')
  }
  if (!attacker.alive) {
    return invalidPreview('Attacker is dead')
  }
  if (attacker.winded) {
    return invalidPreview('Attacker is winded and cannot attack')
  }

  const target = findChampionAt(state, opp, targetCol)
  if (!target) {
    return invalidPreview('No living target at that column')
  }

  const { damage } = computeAttackDamage(state, attacker, target)

  const targetDies = target.hp - damage <= 0
  const targetHpAfter = Math.max(0, target.hp - damage)

  // Attacker steps forward and becomes EXPOSED after attacking.
  const attackerStatusAfter: Status | null = 'exposed'

  return {
    valid: true,
    damage,
    attackerColAfter: attacker.col,
    attackerStatusAfter,
    targetHpAfter,
    targetDies,
    guardedHit: target.guarded,
  }
}

function invalidPreview(reason: string): AttackPreview {
  return {
    valid: false,
    reason,
    damage: 0,
    attackerColAfter: -1,
    attackerStatusAfter: null,
    targetHpAfter: 0,
    targetDies: false,
  }
}

/**
 * Resolve an attack. Returns result plus a new (copied) state; does not mutate input.
 * Handles damage, status effects, abilities, graves, winded clearing (soft-lock), win check.
 */
export function resolveAttack(
  state: GameState,
  attackerCol: number,
  targetCol: number,
): { result: AttackResult; newState: GameState } {
  const active = state.activePlayer
  const opp = opponentOf(active)

  const preview = computeAttackPreview(state, attackerCol, targetCol)
  if (!preview.valid) {
    const result: AttackResult = {
      ...preview,
      gravePlaced: false,
      graves: [...state.graves],
      softLockCleared: false,
    }
    return { result, newState: state }
  }

  const { damage, isDirectClash } = computeAttackDamage(
    state,
    findChampionAt(state, active, attackerCol)!,
    findChampionAt(state, opp, targetCol)!,
  )

  // Deep copy state.
  const newState: GameState = {
    turn: state.turn,
    activePlayer: state.activePlayer,
    p1: state.p1.map(copyChampion),
    p2: state.p2.map(copyChampion),
    graves: [...state.graves],
    gameOver: state.gameOver,
    winner: state.winner,
    parleyAvailable: state.parleyAvailable,
    parleyUsed: state.parleyUsed,
  }

  const newAttacker = findChampionAt(newState, active, attackerCol)!
  const newTarget = findChampionAt(newState, opp, targetCol)!

  // Guarded is halved inside computeAttackDamage so the preview agrees;
  // here we only consume the shield.
  const finalDamage = damage
  if (newTarget.guarded) {
    newTarget.guarded = false
  }

  // Apply damage to target.
  newTarget.hp = Math.max(0, newTarget.hp - finalDamage)
  const targetDies = newTarget.hp === 0
  if (targetDies) {
    newTarget.alive = false
    newState.graves.push({ col: newTarget.col, owner: opp })
  }

  // Apply champion abilities (4★/5★).
  applyAbility(newState, newAttacker, newTarget, isDirectClash, targetDies)

  // Attacker steps forward and becomes EXPOSED (+2 incoming damage).
  newAttacker.exposed = true
  newAttacker.winded = false

  // Advance turn and swap active player.
  newState.turn += 1
  newState.activePlayer = opp

  // Clear parley if available (consumed or forfeited by attacking).
  if (newState.parleyAvailable && !newState.parleyUsed) {
    newState.parleyUsed = true
    newState.parleyAvailable = false
  }

  // Check game over.
  const p1Living = countLiving(newState, 'p1')
  const p2Living = countLiving(newState, 'p2')
  if (p1Living === 0 || p2Living === 0) {
    newState.gameOver = true
    newState.winner = p1Living === 0 ? 'p2' : 'p1'
  }

  const softLockCleared = clearWindedSoftLock(newState)

  const result: AttackResult = {
    valid: true,
    damage: finalDamage,
    attackerColAfter: newAttacker.col,
    attackerStatusAfter: 'exposed',
    targetHpAfter: newTarget.hp,
    targetDies,
    gravePlaced: targetDies,
    graves: newState.graves,
    softLockCleared,
  }

  return { result, newState }
}

/**
 * Begin a turn for the active player:
 * - Champions that are WIND finish their rest and become ready again.
 * - Champions that are EXPOSED (attacked previous turn) pull back and become WIND (cannot attack this turn).
 * - Soft-lock: if only 1 champion alive, clear WIND.
 * - Opening Parley for p2's first turn.
 */
export function beginTurn(state: GameState): {
  state: GameState
  messages: string[]
} {
  const active = state.activePlayer
  const messages: string[] = []
  const newState: GameState = {
    ...state,
    p1: state.p1.map(copyChampion),
    p2: state.p2.map(copyChampion),
  }
  const champs = getPlayerChampions(newState, active)

  for (const c of champs) {
    if (!c.alive) continue
    if (c.winded) {
      // Finished resting; ready to attack again next cycle.
      c.winded = false
      messages.push(`${c.name} is no longer winded.`)
    } else if (c.exposed) {
      // Pulls back and becomes winded; cannot attack this turn.
      c.exposed = false
      c.winded = true
      messages.push(`${c.name} is winded and cannot attack this turn.`)
    }
  }

  // Soft-lock prevention: if only 1 champion alive on this side, clear winded.
  if (countLiving(newState, active) === 1) {
    for (const c of champs) {
      if (c.winded) {
        c.winded = false
        messages.push(`${c.name}'s winded cleared (last champion standing).`)
      }
    }
  }

  // Opening Parley: second player's very first turn.
  if (newState.turn === 2 && active === 'p2' && !newState.parleyUsed) {
    newState.parleyAvailable = true
    messages.push(
      'Opening Parley available: swap 2 allies or grant Guarded to 1 ally.',
    )
  }

  return { state: newState, messages }
}

/**
 * Pass a turn without attacking. Fallback used only when the active side has
 * no legal attacker at all (e.g. every living champion is winded after enemy
 * abilities). Hands play to the opponent without touching damage or statuses;
 * the opponent's beginTurn() runs through the normal path afterwards.
 */
export function passTurn(state: GameState): GameState {
  return {
    ...state,
    turn: state.turn + 1,
    activePlayer: opponentOf(state.activePlayer),
    p1: state.p1.map(copyChampion),
    p2: state.p2.map(copyChampion),
    graves: [...state.graves],
  }
}

/** Apply champion abilities after damage. */
function applyAbility(
  state: GameState,
  attacker: Champion,
  target: Champion,
  isDirectClash: boolean,
  targetDies: boolean,
): void {
  const opp = opponentOf(state.activePlayer)

  switch (attacker.id) {
    case 'khorvath-chain-binder': {
      // CD 2: swaps target into Khorvath's column & exposes them.
      if (attacker.cooldown <= 0 && target.alive) {
        const t = findChampionAt(state, opp, target.col)
        if (t) {
          t.col = attacker.col
          t.exposed = true
        }
        attacker.cooldown = 2
      } else if (attacker.cooldown > 0) {
        attacker.cooldown -= 1
      }
      break
    }
    case 'sister-hollow-tooth': {
      // Passive: whenever any unit dies, heal lowest-HP ally by 4 and pull an exposed ally back.
      if (targetDies) {
        const allies = getPlayerChampions(state, state.activePlayer).filter(
          (c) => c.alive,
        )
        if (allies.length > 0) {
          allies.sort((a, b) => a.hp - b.hp)
          allies[0].hp = Math.min(allies[0].maxHp, allies[0].hp + 4)
        }
        const exposed = allies.find((c) => c.exposed)
        if (exposed) exposed.exposed = false
      }
      break
    }
    case 'vael-ash-taxer': {
      // CD 2: the 3-damage mark is folded into computeAttackDamage so the
      // preview shows the real HP loss; here we only spend the cooldown.
      if (attacker.cooldown <= 0) attacker.cooldown = 2
      else attacker.cooldown -= 1
      break
    }
    case 'orin-salt-bearer': {
      // CD 2: grants Guarded to lowest-HP other ally.
      if (attacker.cooldown <= 0) {
        const allies = getPlayerChampions(state, state.activePlayer).filter(
          (c) => c.alive && c.id !== attacker.id,
        )
        if (allies.length > 0) {
          allies.sort((a, b) => a.hp - b.hp)
          allies[0].guarded = true
        }
        attacker.cooldown = 2
      } else if (attacker.cooldown > 0) {
        attacker.cooldown -= 1
      }
      break
    }
    case 'solvane-eclipse-bell': {
      // CD 2: Direct Clash exposes both enemies adjacent to target.
      // (+2 dmg on direct clash is handled in computeAttackDamage for preview truthfulness.)
      if (attacker.cooldown <= 0 && isDirectClash) {
        const adjCols = [target.col - 1, target.col + 1]
        for (const c of adjCols) {
          const adj = findChampionAt(state, opp, c)
          if (adj && adj.alive) adj.exposed = true
        }
        attacker.cooldown = 2
      } else if (attacker.cooldown > 0) {
        attacker.cooldown -= 1
      }
      break
    }
    default:
      applyGenericAbility(state, attacker, target)
      break
  }
}

/**
 * Shared reserve-roster abilities. Active kinds follow the CD 2 rhythm of the
 * starter set; passive kinds (execute / vengeance / bulwark) are already folded
 * into computeAttackDamage so previews stay truthful.
 */
function applyGenericAbility(
  state: GameState,
  attacker: Champion,
  target: Champion,
): void {
  const kind = attacker.abilityKind
  if (!kind || kind === 'execute' || kind === 'vengeance' || kind === 'bulwark') return

  if (attacker.cooldown > 0) {
    attacker.cooldown -= 1
    return
  }

  const opp = opponentOf(state.activePlayer)
  const allies = getPlayerChampions(state, state.activePlayer).filter((c) => c.alive)

  switch (kind) {
    case 'expose': {
      if (target.alive) target.exposed = true
      break
    }
    case 'guard': {
      const others = allies.filter((c) => c.id !== attacker.id)
      if (others.length > 0) {
        others.sort((a, b) => a.hp - b.hp)
        others[0].guarded = true
      }
      break
    }
    case 'mend': {
      const others = allies.filter((c) => c.id !== attacker.id)
      if (others.length > 0) {
        others.sort((a, b) => a.hp - b.hp)
        const amount = attacker.star === 5 ? 6 : 4
        others[0].hp = Math.min(others[0].maxHp, others[0].hp + amount)
      }
      break
    }
    case 'brand': {
      // Rider damage is folded into computeAttackDamage so previews stay truthful.
      break
    }
    case 'cleave': {
      const splash = attacker.star === 5 ? 3 : 2
      for (const col of [target.col - 1, target.col + 1]) {
        const adj = findChampionAt(state, opp, col)
        if (!adj) continue
        adj.hp = Math.max(0, adj.hp - splash)
        if (adj.hp === 0) {
          adj.alive = false
          state.graves.push({ col: adj.col, owner: opp })
        }
      }
      break
    }
  }

  attacker.cooldown = 2
}

/** Clear winded status if only 1 champion alive on either side (soft-lock). */
function clearWindedSoftLock(state: GameState): boolean {
  let cleared = false
  for (const player of ['p1', 'p2'] as PlayerId[]) {
    if (countLiving(state, player) === 1) {
      for (const c of getPlayerChampions(state, player)) {
        if (c.winded) {
          c.winded = false
          cleared = true
        }
      }
    }
  }
  return cleared
}

/** Execute Opening Parley: swap two allies' columns. */
export function executeParleySwap(
  state: GameState,
  colA: number,
  colB: number,
): { state: GameState; valid: boolean; reason?: string } {
  const active = state.activePlayer
  if (!state.parleyAvailable || state.parleyUsed) {
    return { state, valid: false, reason: 'Parley not available' }
  }
  const champs = getPlayerChampions(state, active)
  const a = champs.find((c) => c.col === colA && c.alive)
  const b = champs.find((c) => c.col === colB && c.alive)
  if (!a || !b) {
    return { state, valid: false, reason: 'Both columns must have living allies' }
  }
  const newState: GameState = {
    ...state,
    p1: state.p1.map(copyChampion),
    p2: state.p2.map(copyChampion),
  }
  const na = getPlayerChampions(newState, active).find((c) => c.id === a.id)!
  const nb = getPlayerChampions(newState, active).find((c) => c.id === b.id)!
  ;[na.col, nb.col] = [nb.col, na.col]
  newState.parleyUsed = true
  newState.parleyAvailable = false
  return { state: newState, valid: true }
}

/** Execute Opening Parley: grant Guarded to one ally. */
export function executeParleyGuarded(
  state: GameState,
  col: number,
): { state: GameState; valid: boolean; reason?: string } {
  const active = state.activePlayer
  if (!state.parleyAvailable || state.parleyUsed) {
    return { state, valid: false, reason: 'Parley not available' }
  }
  const champs = getPlayerChampions(state, active)
  const c = champs.find((ch) => ch.col === col && ch.alive)
  if (!c) {
    return { state, valid: false, reason: 'No living ally at that column' }
  }
  const newState: GameState = {
    ...state,
    p1: state.p1.map(copyChampion),
    p2: state.p2.map(copyChampion),
  }
  const nc = getPlayerChampions(newState, active).find((ch) => ch.id === c.id)!
  nc.guarded = true
  newState.parleyUsed = true
  newState.parleyAvailable = false
  return { state: newState, valid: true }
}
