import { beforeEach, describe, expect, test } from 'vitest'
import { useGameStore } from './gameStore'
import { useProfileStore } from './profileStore'
import { ALL_CHAMPION_IDS, STARTER_CHAMPION_IDS } from '../data/unlocks'
import { CHAMPION_DEFS, makeChampion, starterTeam } from '../data/champions'
import { ALL_STAGES } from '../data/campaign'
import { readStoredWarband, WARBAND_STORAGE_KEY } from '../lib/warbandSelection'

/** A legal, non-starter warband: five distinct 3★ champions, 15★ total. */
const PICKS = CHAMPION_DEFS.filter(
  (d) => d.star === 3 && !STARTER_CHAMPION_IDS.includes(d.id),
)
  .slice(0, 5)
  .map((d) => d.id)

const teamOf = (ids: string[]) =>
  ids.map((id, col) => makeChampion(CHAMPION_DEFS.find((d) => d.id === id)!, col))

const STAGE = ALL_STAGES[0].id

beforeEach(() => {
  localStorage.clear()
  useProfileStore.setState({ unlockedChampions: [...ALL_CHAMPION_IDS] })
  useGameStore.setState({
    screen: 'MAIN_MENU',
    state: null,
    matchStarted: false,
    pendingStageId: null,
    activeStageId: null,
  })
  useGameStore.getState().setDraft(teamOf(PICKS))
})

describe('warband is the single source of truth', () => {
  test('the fixture is legal, non-starter and five champions', () => {
    expect(PICKS).toHaveLength(5)
    expect(new Set(PICKS).size).toBe(5)
    expect(useGameStore.getState().draftValidation.valid).toBe(true)
    const starterIds = starterTeam().map((c) => c.id)
    expect(PICKS.some((id) => !starterIds.includes(id))).toBe(true)
  })

  test('campaign starts with exactly the picked five', () => {
    useGameStore.getState().startStage(STAGE)
    const state = useGameStore.getState().state
    expect(state).not.toBeNull()
    expect(state!.p1.map((c) => c.id).sort()).toEqual([...PICKS].sort())
    expect(useGameStore.getState().activeStageId).toBe(STAGE)
  })

  test('free skirmish uses the picked five, not the starter five', () => {
    useGameStore.getState().quickSkirmish()
    const state = useGameStore.getState().state
    expect(state).not.toBeNull()
    expect(state!.p1.map((c) => c.id).sort()).toEqual([...PICKS].sort())
  })

  test('a locked champion blocks the march and the draft is kept unchanged', () => {
    useProfileStore.setState({ unlockedChampions: [PICKS[0]] })
    useGameStore.getState().validateDraft()
    useGameStore.getState().startStage(STAGE)

    const store = useGameStore.getState()
    expect(store.screen).toBe('WARBAND_DRAFT')
    expect(store.state).toBeNull()
    expect(store.pendingStageId).toBe(STAGE)
    expect(store.draft.map((c) => c.id).sort()).toEqual([...PICKS].sort())
    expect(store.draftValidation.valid).toBe(false)
    expect(store.draftValidation.reason).toMatch(/Locked champion/)
  })

  test('an over-cap warband blocks the march instead of falling back', () => {
    const heavy = CHAMPION_DEFS.filter((d) => d.star === 5)
      .slice(0, 4)
      .map((d) => d.id)
      .concat(CHAMPION_DEFS.find((d) => d.star === 3)!.id)
    useGameStore.getState().setDraft(teamOf(heavy))
    useGameStore.getState().startStage(STAGE)

    const store = useGameStore.getState()
    expect(store.screen).toBe('WARBAND_DRAFT')
    expect(store.state).toBeNull()
    expect(store.draft.map((c) => c.id).sort()).toEqual([...heavy].sort())
    expect(store.draftValidation.reason).toMatch(/cap is 19/)
  })

  test('assigning a locked champion is refused', () => {
    const lockedId = CHAMPION_DEFS.find((d) => !PICKS.includes(d.id))!.id
    useProfileStore.setState({ unlockedChampions: [PICKS[0]] })
    const before = useGameStore.getState().draft.map((c) => c.id)
    useGameStore.getState().clearSlot(4)
    useGameStore.getState().assignChampion(lockedId, 4)
    expect(useGameStore.getState().draft.map((c) => c.id)).toEqual(before.slice(0, 4))
  })
})

describe('selection persistence', () => {
  test('the picked five are written to storage as ids and columns only', () => {
    const raw = localStorage.getItem(WARBAND_STORAGE_KEY)
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!) as { version: number; entries: Array<{ id: string; col: number }> }
    expect(parsed.version).toBe(1)
    expect(parsed.entries.map((e) => e.id).sort()).toEqual([...PICKS].sort())
    expect(parsed.entries.map((e) => e.col).sort()).toEqual([0, 1, 2, 3, 4])
    expect(raw).not.toContain('"hp"')
    expect(raw).not.toContain('"atk"')
  })

  test('a relaunch restores the same five from storage', () => {
    const restored = readStoredWarband()
    expect(restored.status).toBe('ok')
    if (restored.status !== 'ok') return
    expect(restored.champions.map((c) => c.id).sort()).toEqual([...PICKS].sort())
    expect(restored.champions.map((c) => c.col).sort()).toEqual([0, 1, 2, 3, 4])
  })
})
