/**
 * Save migration for the progression overhaul.
 * Existing saves keep every champion they effectively had (grandfathered) and
 * receive a gem grant. A fresh save starts with the five-champion starter set.
 */

import { ALL_CHAMPION_IDS, STARTER_CHAMPION_IDS } from '../data/unlocks'

interface LegacyProfile {
  totalXp?: number
  cleared?: string[]
  victories?: number
  oathRank?: number
  gems?: number
  unlockedChampions?: string[]
  language?: string
}

export const MIGRATION_GEM_GRANT = 300

export function migrateProfileState(
  persisted: unknown,
  version: number,
): Record<string, unknown> {
  const raw = (persisted && typeof persisted === 'object' ? persisted : {}) as LegacyProfile
  // v3 removed the Arabic locale. A saved 'ar' setting falls back to English;
  // English and French are kept untouched.
  const save: LegacyProfile = raw.language === 'ar' ? { ...raw, language: 'en' } : raw

  if (version >= 2 && Array.isArray(save.unlockedChampions)) {
    return save as Record<string, unknown>
  }

  const hadProgress =
    (save.totalXp ?? 0) > 0 ||
    (save.cleared?.length ?? 0) > 0 ||
    (save.victories ?? 0) > 0 ||
    (save.oathRank ?? 0) > 0

  return {
    ...save,
    // Never wipe an existing collection: players who had all 39 keep them.
    unlockedChampions: hadProgress ? [...ALL_CHAMPION_IDS] : [...STARTER_CHAMPION_IDS],
    gems: (save.gems ?? 0) + (hadProgress ? MIGRATION_GEM_GRANT : 0),
  }
}
