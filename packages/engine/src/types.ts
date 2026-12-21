export type PlayerId = 'p1' | 'p2'

export type Star = 3 | 4 | 5

export type Status = 'exposed' | 'winded' | 'guarded'

/**
 * Shared, engine-level ability archetypes for champions beyond the bespoke
 * starter ten. The bespoke ids keep their hand-tuned behaviour in
 * combatEngine/attackMath; these kinds let any new champion carry a legal,
 * preview-truthful kit.
 *
 *   expose     active  · marks the target EXPOSED (CD 2)
 *   guard      active  · grants GUARDED to the lowest-HP other ally (CD 2)
 *   mend       active  · heals the lowest-HP other ally (CD 2)
 *   brand      active  · the target takes extra damage after the blow (CD 2)
 *   cleave     active  · enemies beside the target take splash damage (CD 2)
 *   execute    passive · +2 damage against a target at half HP or less
 *   vengeance  passive · +1 damage per fallen ally
 *   bulwark    passive · incoming damage reduced by 1 (never below 1)
 */
export type AbilityKind =
  | 'expose'
  | 'guard'
  | 'mend'
  | 'brand'
  | 'cleave'
  | 'execute'
  | 'vengeance'
  | 'bulwark'

export interface Champion {
  id: string
  name: string
  star: Star
  hp: number
  maxHp: number
  atk: number
  imagePath?: string
  col: number
  alive: boolean
  exposed: boolean
  winded: boolean
  guarded: boolean
  cooldown: number
  ability?: string
  /** Generic engine archetype for champions outside the bespoke starter set. */
  abilityKind?: AbilityKind
}

export interface Grave {
  col: number
  owner: PlayerId
}

export interface GameState {
  turn: number // 1-based
  activePlayer: PlayerId
  p1: Champion[]
  p2: Champion[]
  graves: Grave[]
  gameOver: boolean
  winner: PlayerId | null
  // Opening Parley state for the second player's first turn
  parleyAvailable: boolean
  parleyUsed: boolean
}

export interface AttackPreview {
  valid: boolean
  reason?: string
  damage: number
  attackerColAfter: number
  attackerStatusAfter: Status | null
  targetHpAfter: number
  targetDies: boolean
  /** True when the target's Guarded ward will halve this blow. */
  guardedHit?: boolean
}

export interface AttackResult extends AttackPreview {
  gravePlaced: boolean
  graves: Grave[]
  softLockCleared: boolean
}

export interface ChampionDef {
  id: string
  name: string
  star: Star
  hp: number
  atk: number
  imagePath?: string
  ability?: string
  cooldown?: number
  passive?: boolean
  abilityKind?: AbilityKind
}