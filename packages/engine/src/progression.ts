/**
 * Pure progression math for the Salt Road campaign.
 * No React, no persistence — the profile store feeds these functions.
 */

export const MAX_LEVEL = 30

/** XP required to go from `level` to `level + 1`. */
export function xpForLevel(level: number): number {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)))
  return 100 + (l - 1) * 50
}

/** Cumulative XP needed to reach the start of `level`. */
export function totalXpForLevel(level: number): number {
  let total = 0
  for (let l = 1; l < level; l += 1) total += xpForLevel(l)
  return total
}

export interface LevelInfo {
  level: number
  xpIntoLevel: number
  xpForNext: number
  progress: number
}

/** Resolve a lifetime XP total into a level and the bar towards the next. */
export function levelFromTotalXp(totalXp: number): LevelInfo {
  let remaining = Math.max(0, Math.floor(totalXp))
  let level = 1
  while (level < MAX_LEVEL && remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level)
    level += 1
  }
  const xpForNext = level >= MAX_LEVEL ? 0 : xpForLevel(level)
  return {
    level,
    xpIntoLevel: level >= MAX_LEVEL ? 0 : remaining,
    xpForNext,
    progress: level >= MAX_LEVEL ? 1 : remaining / xpForNext,
  }
}

const TITLES: Array<{ level: number; title: string }> = [
  { level: 1, title: 'Road-Bound' },
  { level: 3, title: 'Oath-Sworn' },
  { level: 5, title: 'Banner-Captain' },
  { level: 8, title: 'Salt Marshal' },
  { level: 12, title: 'Warden of the Road' },
  { level: 16, title: 'Crown-Breaker' },
  { level: 22, title: 'Parley-Master' },
]

/** The honorific carried at a given level. */
export function levelTitle(level: number): string {
  let title = TITLES[0].title
  for (const entry of TITLES) {
    if (level >= entry.level) title = entry.title
  }
  return title
}

export interface OathRank {
  rank: number
  cost: number
  hp: number
  atk: number
  label: string
}

/** Five permanent warband upgrades bought with brass. */
export const OATH_RANKS: OathRank[] = [
  { rank: 1, cost: 30, hp: 1, atk: 0, label: 'Iron Stitch' },
  { rank: 2, cost: 60, hp: 1, atk: 0, label: 'Riveted Plate' },
  { rank: 3, cost: 90, hp: 0, atk: 1, label: 'Whetted Edge' },
  { rank: 4, cost: 140, hp: 1, atk: 0, label: 'Slate Bulwark' },
  { rank: 5, cost: 200, hp: 0, atk: 1, label: 'Blood-Gold Oath' },
]

/** Cumulative HP/ATK granted by the warband oath at a given rank. */
export function oathBonuses(rank: number): { hp: number; atk: number } {
  let hp = 0
  let atk = 0
  for (const entry of OATH_RANKS) {
    if (entry.rank <= rank) {
      hp += entry.hp
      atk += entry.atk
    }
  }
  return { hp, atk }
}

/** The next oath rank, or null when the oath is complete. */
export function nextOathRank(rank: number): OathRank | null {
  return OATH_RANKS.find((entry) => entry.rank === rank + 1) ?? null
}
