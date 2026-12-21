import { describe, expect, test } from 'vitest'
import { MIGRATION_GEM_GRANT, migrateProfileState } from './profileMigration'
import { ALL_CHAMPION_IDS, STARTER_CHAMPION_IDS } from '../data/unlocks'

describe('profile migration for the progression overhaul', () => {
  test('a fresh save starts with the five starters and no gems', () => {
    const migrated = migrateProfileState({ totalXp: 0, cleared: [] }, 1)
    expect(migrated.unlockedChampions).toEqual(STARTER_CHAMPION_IDS)
    expect(migrated.gems).toBe(0)
  })

  test('an existing save is grandfathered, not wiped', () => {
    const migrated = migrateProfileState(
      { totalXp: 900, cleared: ['marches-1'], victories: 4, gems: 20 },
      1,
    )
    expect(migrated.unlockedChampions).toEqual(ALL_CHAMPION_IDS)
    expect(migrated.gems).toBe(20 + MIGRATION_GEM_GRANT)
  })

  test('a v2 save is left alone', () => {
    const save = { unlockedChampions: ['ash-road-watchman'], gems: 55 }
    expect(migrateProfileState(save, 2)).toMatchObject(save)
  })

  test('a saved Arabic language setting migrates to English', () => {
    const migrated = migrateProfileState(
      { unlockedChampions: ['ash-road-watchman'], gems: 55, language: 'ar' },
      2,
    )
    expect(migrated.language).toBe('en')
    expect(migrated.gems).toBe(55)
  })

  test('English and French settings survive the migration', () => {
    expect(migrateProfileState({ language: 'fr' }, 3).language).toBe('fr')
    expect(migrateProfileState({ language: 'en' }, 3).language).toBe('en')
  })
})
