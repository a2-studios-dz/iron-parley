import type { Champion, GameState, PlayerId } from './types'

/**
 * Extra HP the attacker's ability strips from the primary target after the
 * blow. Folded into the shared math so the hover preview and the resolved
 * attack can never disagree. It only fires when the ability is off cooldown
 * and the target survives the blow itself (a corpse cannot be marked).
 */
function abilityRiderDamage(attacker: Champion, targetSurvivesBlow: boolean): number {
  if (!targetSurvivesBlow || attacker.cooldown > 0) return 0
  if (attacker.id === 'vael-ash-taxer') return 3
  if (attacker.abilityKind === 'brand') return attacker.star === 5 ? 4 : 3
  return 0
}

/**
 * Shared damage math. computeAttackPreview() and resolveAttack() BOTH call this
 * so hover previews never lie about actual attack outcomes.
 *
 * Damage formula:
 *   base = attacker.atk
 *   +1 if Direct Clash (same column)
 *   +2 if attacker is Oswin Bell-Breaker and Direct Clash
 *   -1 per living 3★ ally adjacent to target (Cross-Strike / Flank Cover, max -2)
 *   +2 if target is EXPOSED
 *   minimum 1
 *   + ability rider (Vael's mark / brand) when it fires
 */
export function computeAttackDamage(
  state: GameState,
  attacker: Champion,
  target: Champion,
): { damage: number; isDirectClash: boolean; flankCoverReduction: number } {
  const isDirectClash = attacker.col === target.col

  let damage = attacker.atk

  // Direct Clash: +1 damage and ignores Flank Cover.
  if (isDirectClash) {
    damage += 1
  }

  // Oswin Bell-Breaker (5★): Direct Clash deals +2 dmg (only when cooldown ready).
  if (attacker.id === 'oswin-bell-breaker' && isDirectClash && attacker.cooldown <= 0) {
    damage += 2
  }

  // Reserve-roster passives (shared archetypes).
  if (attacker.abilityKind === 'execute' && target.hp <= target.maxHp / 2) {
    damage += 2
  }
  if (attacker.abilityKind === 'vengeance') {
    const fallenAllies = getPlayerChampions(state, state.activePlayer).filter(
      (c) => !c.alive,
    ).length
    damage += fallenAllies
  }

  let flankCoverReduction = 0
  if (!isDirectClash) {
    // Cross-Strike: -1 damage per living 3★ ally adjacent to target (max -2).
    const allies = getPlayerChampions(state, state.activePlayer)
    const adjacentCols = [target.col - 1, target.col + 1]
    let adjacentLevies = 0
    for (const c of adjacentCols) {
      const ally = allies.find((a) => a.col === c && a.alive && a.star === 3)
      if (ally) adjacentLevies += 1
    }
    flankCoverReduction = Math.min(adjacentLevies, 2)
    damage -= flankCoverReduction
  }

  // EXPOSED target takes +2 incoming damage.
  if (target.exposed) {
    damage += 2
  }

  // Bulwark: the target shrugs off 1 point of every incoming blow.
  if (target.abilityKind === 'bulwark') {
    damage -= 1
  }

  // Guarded: the next hit is halved, rounded up. Applied in the shared math so
  // hover previews and the real blow can never disagree about it.
  if (target.guarded) {
    damage = Math.ceil(damage / 2)
  }

  // Damage can never be below 1.
  damage = Math.max(1, damage)

  // Direct-HP ability riders are part of the same total, so a preview can never
  // under-report what the blow actually removes.
  damage += abilityRiderDamage(attacker, target.hp - damage > 0)

  return { damage, isDirectClash, flankCoverReduction }
}

/** Returns the opponent player id. */
export function opponentOf(player: PlayerId): PlayerId {
  return player === 'p1' ? 'p2' : 'p1'
}

/** Get a player's champions array. */
export function getPlayerChampions(state: GameState, player: PlayerId): Champion[] {
  return player === 'p1' ? state.p1 : state.p2
}

/** Find a living champion by column for a player. */
export function findChampionAt(
  state: GameState,
  player: PlayerId,
  col: number,
): Champion | undefined {
  return getPlayerChampions(state, player).find((c) => c.col === col && c.alive)
}

/** Count living champions for a player. */
export function countLiving(state: GameState, player: PlayerId): number {
  return getPlayerChampions(state, player).filter((c) => c.alive).length
}

/** Total stars for a player. */
export function totalStars(state: GameState, player: PlayerId): number {
  return getPlayerChampions(state, player).reduce((sum, c) => sum + c.star, 0)
}