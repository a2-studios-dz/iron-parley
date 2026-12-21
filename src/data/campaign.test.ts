import { describe, expect, test } from 'vitest'
import { ALL_STAGES, CAMPAIGN_MUTATORS, CHAPTERS, isStageUnlocked } from './campaign'
import { CHAMPION_DEFS } from './champions'

describe('Salt Road campaign structure', () => {
  test('five chapters of nine stages each', () => {
    expect(CHAPTERS).toHaveLength(5)
    for (const chapter of CHAPTERS) expect(chapter.stages).toHaveLength(9)
    expect(ALL_STAGES).toHaveLength(45)
  })

  test('stage ids are unique and levels run 1..45', () => {
    expect(new Set(ALL_STAGES.map((s) => s.id)).size).toBe(45)
    expect(ALL_STAGES.map((s) => s.level)).toEqual(Array.from({ length: 45 }, (_, i) => i + 1))
  })

  test('every enemy warband is five known champions within the 19★ cap', () => {
    for (const stage of ALL_STAGES) {
      expect(stage.enemy, stage.id).toHaveLength(5)
      expect(new Set(stage.enemy).size, stage.id).toBe(5)
      let stars = 0
      for (const id of stage.enemy) {
        const def = CHAMPION_DEFS.find((d) => d.id === id)
        expect(def, `${stage.id}: ${id}`).toBeTruthy()
        stars += def?.star ?? 0
      }
      expect(stars, stage.id).toBeLessThanOrEqual(19)
    }
  })

  test('every chapter closes on a boss and every stage has an arena', () => {
    for (const chapter of CHAPTERS) {
      expect(chapter.stages[8].boss, chapter.id).toBeTruthy()
      for (const stage of chapter.stages) expect(stage.arena, stage.id).toBeTruthy()
    }
  })

  test('every stage mutator is defined and escalating', () => {
    for (const stage of ALL_STAGES) {
      if (stage.mutator) expect(CAMPAIGN_MUTATORS[stage.mutator], stage.id).toBeTruthy()
    }
    // The first three engagements of every chapter stay clean.
    for (const chapter of CHAPTERS) {
      expect(chapter.stages.slice(0, 3).every((s) => !s.mutator)).toBe(true)
      expect(chapter.stages[8].mutator).toBeTruthy()
    }
  })

  test('the road stays linear: the first stage is open, later stages depend on the previous one', () => {
    expect(isStageUnlocked(ALL_STAGES[0].id, [])).toBe(true)
    expect(isStageUnlocked(ALL_STAGES[1].id, [])).toBe(false)
    expect(isStageUnlocked(ALL_STAGES[1].id, [ALL_STAGES[0].id])).toBe(true)
  })
})
