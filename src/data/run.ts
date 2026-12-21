/**
 * Salt Road Run content and pure helpers.
 * A run is a chain of seven engagements against procedurally scaled warbands.
 * Winning an engagement offers one of three relics; relics buff your warband
 * for the rest of the run. Losing ends it.
 */

import type { Champion, ChampionDef } from '../engine/types'
import { CHAMPION_DEFS, makeChampion } from './champions'

export const RUN_LENGTH = 7

export interface RunEncounter {
  name: string
  epithet: string
  lore: string
}

export const RUN_ENCOUNTERS: RunEncounter[] = [
  {
    name: 'The Cinder Gate',
    epithet: 'First Engagement',
    lore: 'The gate burns without fuel. Something behind it has been waiting for a warband with nerve enough to knock.',
  },
  {
    name: 'Marsh of Names',
    epithet: 'Second Engagement',
    lore: 'Every reed carries a name. The marsh asks which of yours you are willing to lose.',
  },
  {
    name: 'The Drowned Ledger',
    epithet: 'Third Engagement',
    lore: 'A customs house under three feet of brine, still auditing. The clerks have no faces left, only signatures.',
  },
  {
    name: 'Gilded Checkpoint',
    epithet: 'Fourth Engagement',
    lore: 'The Crown tolls the road even here. The collector has been dead for years and has not missed a day of work.',
  },
  {
    name: 'The Weeping Stair',
    epithet: 'Fifth Engagement',
    lore: 'Each step is a name, each name is wet. Climb far enough and you find your own, half worn away.',
  },
  {
    name: 'Throne Approach',
    epithet: 'Sixth Engagement',
    lore: 'The last ledger waits where the stair widens. Behind it, a king who has been dead often enough to stop noticing.',
  },
  {
    name: 'The Salt Throne',
    epithet: 'Final Engagement · Boss',
    lore: 'The Effigy stands before the throne, wearing the crown at an angle that suggests it remembers being alive and resents the interruption.',
  },
]

export interface RunRelic {
  id: string
  name: string
  tier: 'common' | 'rare' | 'oath'
  text: string
  hp?: number
  atk?: number
  /** Restrict the bonus to one star band. */
  star?: 3 | 4 | 5
  /** One random ally begins Guarded. */
  guard?: boolean
  /** One random enemy begins Exposed. */
  exposeEnemy?: boolean
  /** Extra brass when the run is completed. */
  brass?: number
}

export const RUN_RELICS: RunRelic[] = [
  { id: 'whetstone', name: 'Whetstone', tier: 'common', text: 'Every champion gains +1 ATK.', atk: 1 },
  { id: 'salt-plate', name: 'Salt Plate', tier: 'common', text: 'Every champion gains +2 HP.', hp: 2 },
  { id: 'levy-banner', name: 'Levy Banner', tier: 'common', text: '3★ Levies gain +1 ATK and +1 HP.', atk: 1, hp: 1, star: 3 },
  { id: 'sworn-edge', name: 'Sworn Edge', tier: 'rare', text: '4★ Sworn gain +2 ATK.', atk: 2, star: 4 },
  { id: 'warden-crown', name: 'Warden Crown', tier: 'rare', text: '5★ Calamities gain +1 ATK and +2 HP.', atk: 1, hp: 2, star: 5 },
  { id: 'iron-ration', name: 'Iron Ration', tier: 'common', text: 'Every champion gains +3 HP.', hp: 3 },
  { id: 'grave-ward', name: 'Grave Ward', tier: 'rare', text: 'One random ally begins Guarded.', guard: true },
  { id: 'hex-nail', name: 'Hex Nail', tier: 'rare', text: 'One random enemy begins Exposed.', exposeEnemy: true },
  { id: 'blood-gold', name: 'Blood-Gold', tier: 'oath', text: 'Every champion gains +1 ATK and +1 HP.', atk: 1, hp: 1 },
  { id: 'salt-crown', name: 'Salt Crown', tier: 'oath', text: '5★ Calamities gain +2 ATK and +3 HP.', atk: 2, hp: 3, star: 5 },
  { id: 'toll-ledger', name: 'Toll Ledger', tier: 'common', text: 'Completing the run pays +60 brass.', brass: 60 },
  { id: 'cinder-glass', name: 'Cinder Glass', tier: 'rare', text: 'Every champion gains +2 ATK.', atk: 2 },
]

/** Deterministic PRNG so a run seed reproduces the same road. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), t | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function nextRunSeed(seed: number): number {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0
}

/** Star budget for an engagement: the road hardens as you climb. */
export function runEnemyBudget(depth: number): number {
  return Math.min(19, 14 + Math.max(1, Math.min(RUN_LENGTH, depth)))
}

export function isBossDepth(depth: number): boolean {
  return depth >= RUN_LENGTH
}

/** Build the enemy warband for an engagement. */
export function makeRunEnemy(depth: number, seed: number): Champion[] {
  const rand = mulberry32(seed)
  const budget = runEnemyBudget(depth)

  // Start from five Levies (always affordable) and upgrade slots while the
  // budget allows, so the line is exactly five champions and never overspends.
  const levies = shuffle(
    CHAMPION_DEFS.filter((d) => d.star === 3),
    rand,
  )
  const picked: ChampionDef[] = []

  // The final engagement is anchored by a Calamity.
  if (isBossDepth(depth)) {
    const fives = shuffle(
      CHAMPION_DEFS.filter((d) => d.star === 5),
      rand,
    )
    picked.push(fives[0])
  }
  for (const levy of levies) {
    if (picked.length >= 5) break
    if (!picked.includes(levy)) picked.push(levy)
  }

  let spent = picked.reduce((sum, d) => sum + d.star, 0)

  for (let i = 0; i < picked.length; i += 1) {
    const current = picked[i]
    const candidates = shuffle(
      CHAMPION_DEFS.filter(
        (d) =>
          d.star > current.star &&
          !picked.includes(d) &&
          spent - current.star + d.star <= budget,
      ),
      rand,
    )
    const upgrade = candidates[0]
    if (upgrade) {
      spent += upgrade.star - current.star
      picked[i] = upgrade
    }
  }

  const cols = shuffle([0, 1, 2, 3, 4], rand)
  const team = picked.map((def, i) => makeChampion(def, cols[i]))

  if (isBossDepth(depth)) {
    const boss = team.find((c) => c.star === 5) ?? team[0]
    boss.name = 'The King Reborn'
    boss.hp += 8
    boss.maxHp += 8
    boss.atk += 2
  }
  return team
}

/** Apply owned relic bonuses to a player team. */
export function applyRunRelics(team: Champion[], relicIds: string[], seed: number): Champion[] {
  const rand = mulberry32(seed)
  const out = team.map((c) => ({ ...c }))
  for (const id of relicIds) {
    const relic = RUN_RELICS.find((r) => r.id === id)
    if (!relic) continue
    const targets = out.filter((c) => c.alive && (!relic.star || c.star === relic.star))
    for (const c of targets) {
      c.hp += relic.hp ?? 0
      c.maxHp += relic.hp ?? 0
      c.atk += relic.atk ?? 0
    }
    if (relic.guard) {
      const pool = targets.length > 0 ? targets : out
      const target = pool[Math.floor(rand() * pool.length)]
      if (target) target.guarded = true
    }
  }
  return out
}

/** Apply enemy-facing relic effects (hexes) to the opposing warband. */
export function applyRunHexes(team: Champion[], relicIds: string[], seed: number): Champion[] {
  const rand = mulberry32(seed)
  const out = team.map((c) => ({ ...c }))
  if (relicIds.includes('hex-nail') && out.length > 0) {
    const target = out[Math.floor(rand() * out.length)]
    target.exposed = true
  }
  return out
}

/** Three relics you do not own yet. */
export function runRelicChoices(seed: number, owned: string[]): string[] {
  const rand = mulberry32(seed)
  const pool = shuffle(
    RUN_RELICS.filter((r) => !owned.includes(r.id)),
    rand,
  )
  return pool.slice(0, 3).map((r) => r.id)
}

export function runSpoils(depth: number, won: boolean): { brass: number; xp: number } {
  if (!won) {
    return { brass: Math.floor(3 + depth * 1.5), xp: 10 + depth * 4 }
  }
  const boss = isBossDepth(depth) ? 2 : 1
  return { brass: (8 + depth * 4) * boss, xp: (20 + depth * 10) * boss }
}
