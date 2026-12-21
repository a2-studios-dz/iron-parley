/**
 * Cloud-save payload.
 * The client owns the shape; the server validates and caps it so a hostile
 * save cannot bloat the database or smuggle in non-JSON values.
 */

import { CHAMPION_DEFS } from '@iron-parley/content'
import { STARTER_CHAMPION_IDS } from '@iron-parley/content/economy'

export interface ProfileData {
  totalXp: number
  brass: number
  gems: number
  unlockedChampions: string[]
  cleared: string[]
  oathRank: number
  victories: number
  defeats: number
  streak: number
  reduceMotion: boolean
  manualSeen: boolean
  animationSpeed: 0 | 1 | 2
  textSize: 'standard' | 'large'
}

export const emptyProfile = (): ProfileData => ({
  totalXp: 0,
  brass: 0,
  gems: 0,
  unlockedChampions: [...STARTER_CHAMPION_IDS],
  cleared: [],
  oathRank: 0,
  victories: 0,
  defeats: 0,
  streak: 0,
  reduceMotion: false,
  manualSeen: false,
  animationSpeed: 1,
  textSize: 'standard',
})

const ALL_CHAMPION_IDS = CHAMPION_DEFS.map((d) => d.id)

const count = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1_000_000_000, Math.floor(value)))
}

export function normalizeProfile(input: unknown): ProfileData {
  // SQLite stores JSONB as text; Postgres/PGlite return an object.
  let value = input
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value) as unknown
    } catch {
      value = {}
    }
  }
  const raw = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const cleared = Array.isArray(raw.cleared)
    ? [...new Set(raw.cleared.filter((v): v is string => typeof v === 'string').map((v) => v.slice(0, 64)))].slice(0, 500)
    : []
  const speed = raw.animationSpeed
  return {
    totalXp: count(raw.totalXp),
    brass: count(raw.brass),
    gems: count(raw.gems),
    // An absent list predates the progression overhaul: grandfather, never wipe.
    unlockedChampions: Array.isArray(raw.unlockedChampions)
      ? [
          ...new Set(
            raw.unlockedChampions.filter(
              (v): v is string => typeof v === 'string' && ALL_CHAMPION_IDS.includes(v),
            ),
          ),
        ]
      : [...ALL_CHAMPION_IDS],
    cleared,
    oathRank: Math.min(5, count(raw.oathRank)),
    victories: count(raw.victories),
    defeats: count(raw.defeats),
    streak: count(raw.streak),
    reduceMotion: Boolean(raw.reduceMotion),
    manualSeen: Boolean(raw.manualSeen),
    animationSpeed: speed === 0 || speed === 2 ? speed : 1,
    textSize: raw.textSize === 'large' ? 'large' : 'standard',
  }
}

/**
 * Sync conflict rule:
 * - progress numbers take the higher value
 * - gems are authoritative from the base (server) save. Taking the maximum
 *   would resurrect gems that were already spent offline or on another
 *   device: a local save that spent 80 still carries the old, higher number.
 *   The client keeps its pending spends in an intent queue, replays them after
 *   this merge, and then adopts the resulting server balance.
 * - unlocked champions union (a champion is never taken away by a merge)
 * - cleared stages union
 * - booleans OR
 * - display preferences prefer the incoming save
 *
 * The first migration (no cloud save yet) does not go through this merge: the
 * local profile seeds the account directly, so an offline balance is kept.
 */
export function mergeProfiles(base: ProfileData, incoming: ProfileData): ProfileData {
  return {
    totalXp: Math.max(base.totalXp, incoming.totalXp),
    brass: Math.max(base.brass, incoming.brass),
    gems: base.gems,
    unlockedChampions: [...new Set([...base.unlockedChampions, ...incoming.unlockedChampions])].sort(),
    cleared: [...new Set([...base.cleared, ...incoming.cleared])].sort(),
    oathRank: Math.max(base.oathRank, incoming.oathRank),
    victories: Math.max(base.victories, incoming.victories),
    defeats: Math.max(base.defeats, incoming.defeats),
    streak: Math.max(base.streak, incoming.streak),
    reduceMotion: base.reduceMotion || incoming.reduceMotion,
    manualSeen: base.manualSeen || incoming.manualSeen,
    animationSpeed: incoming.animationSpeed,
    textSize: incoming.textSize,
  }
}
