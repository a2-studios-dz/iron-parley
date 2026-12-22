import { create } from 'zustand'
import type {
  AttackPreview,
  AttackResult,
  Champion,
  GameState,
  PlayerId,
} from '../engine/types'
import {
  beginTurn,
  computeAttackPreview,
  createInitialState,
  executeParleyGuarded,
  executeParleySwap,
  passTurn,
  resolveAttack,
  validateTeam,
} from '../engine/combatEngine'
import { chooseAIMove } from '../engine/aiOpponent'
import { CHAMPION_DEFS, enemyWarband, makeChampion, starterTeam } from '../data/champions'
import { getStage, mutatorById, stageEnemyBonus, type ArenaId } from '../data/campaign'
import { applyCampaignMutator } from '../lib/campaignMutator'
import { championIdsUnlockedByStage } from '../data/unlocks'
import { applyRunHexes, applyRunRelics, isBossDepth, makeRunEnemy, nextRunSeed, RUN_ENCOUNTERS } from '../data/run'
import { oathBonuses } from '../engine/progression'
import { soundEngine } from '../audio/soundEngine'
import { useProfileStore, type BattleRewardSummary } from './profileStore'
import { useRunStore } from './runStore'
import {
  readStoredWarband,
  validateWarband,
  writeStoredWarband,
} from '../lib/warbandSelection'

export type Screen = 'MAIN_MENU' | 'WARBAND_DRAFT' | 'BATTLE' | 'CAMPAIGN' | 'RUN' | 'PVP' | 'ICONS'

export interface CombatLogEntry {
  id: string
  text: string
  type: 'attack' | 'ability' | 'death' | 'parley' | 'system'
  tone?: 'player' | 'enemy' | 'neutral'
  turn: number
}

export interface VfxEvent {
  id: string
  type:
    | 'lunge'
    | 'impact'
    | 'direct-clash'
    | 'cross-strike'
    | 'grave'
    | 'exposed'
    | 'wounded'
    | 'guarded'
    | 'marked'
    | 'ability'
    | 'screen-shake'
    | 'floating-text'
    | 'heal-bloom'
    | 'eclipse-mark'
    | 'splash'
  targetCol?: number
  attackerCol?: number
  owner?: PlayerId
  damage?: number
  lethal?: boolean
  text?: string
  timestamp: number
  /** Optional presentation metadata for rarity / champion-specific sigils. */
  attackerId?: string
  attackerStar?: 3 | 4 | 5
  targetId?: string
  targetStar?: 3 | 4 | 5
  sourceId?: string
  ability?: boolean
  guardedHit?: boolean
  extraDamage?: number
  movedToCol?: number
  amount?: number
  graveCount?: number
  delayMs?: number
}

interface GameStore {
  // Screen
  screen: Screen
  setScreen: (s: Screen) => void

  // Draft
  draft: Champion[]
  setDraft: (d: Champion[]) => void
  assignChampion: (defId: string, col: number) => void
  clearSlot: (col: number) => void
  swapSlots: (colA: number, colB: number) => void
  autoFillDraft: () => void
  clearDraft: () => void
  draftValidation: { valid: boolean; reason?: string }
  validateDraft: () => void

  // Match
  state: GameState | null
  matchStarted: boolean
  startMatch: (p1Team: Champion[], p2Team: Champion[]) => void
  quickSkirmish: () => void
  performPlayerAttack: (attackerCol: number, targetCol: number) => void
  startTurn: (currentState: GameState) => GameState
  rematch: () => void
  returnToDraft: () => void
  returnToMenu: () => void

  // Campaign
  activeStageId: string | null
  pendingStageId: string | null
  /** Aesthetic battlefield for the current battle. */
  arenaId: ArenaId
  setArena: (arena: ArenaId) => void
  lastReward: BattleRewardSummary | null
  rewardClaimed: boolean
  startStage: (stageId: string) => void
  setPendingStage: (stageId: string | null) => void
  returnToCampaign: () => void
  claimStageReward: () => BattleRewardSummary | null

  // Run mode
  inRun: boolean
  startRunBattle: () => void
  returnToRun: () => void
  abandonRunBattle: () => void

  // Selection / hover
  selectedAttackerCol: number | null
  hoveredTargetCol: number | null
  preview: AttackPreview | null
  selectAttacker: (col: number | null) => void
  setHoverTarget: (col: number | null) => void
  recomputePreview: () => void

  // Parley
  parleyPhase: boolean
  parleyChoice: 'swap' | 'guarded' | null
  parleyFirstCol: number | null
  parleySecondCol: number | null
  startParley: () => void
  setParleyChoice: (c: 'swap' | 'guarded' | null) => void
  setParleyFirstCol: (col: number | null) => void
  setParleySecondCol: (col: number | null) => void
  confirmParley: () => void
  cancelParley: () => void

  // Log & VFX
  log: CombatLogEntry[]
  addLog: (entry: Omit<CombatLogEntry, 'id'>) => void
  vfxQueue: VfxEvent[]
  pushVfx: (event: Omit<VfxEvent, 'id' | 'timestamp'>) => void
  shiftVfx: () => void
  clearVfx: () => void
  /** Emit rarity-aware attack VFX, ability follow-ups and sound cues (presentation only). */
  emitAttackEffects: (args: {
    attacker: Champion
    target: Champion
    result: AttackResult
    prevState: GameState
    nextState: GameState
    isDirect: boolean
    owner: PlayerId
  }) => void

  // AI
  aiThinking: boolean
  runAITurn: () => Promise<void>

  // Utils
  playerTeam: Champion[]
  enemyTeam: Champion[]
  isPlayerTurn: () => boolean
}

const now = () => Date.now()
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const EMPTY_LOG: CombatLogEntry[] = []

const newLogEntry = (
  text: string,
  type: CombatLogEntry['type'],
  turn: number,
  tone?: CombatLogEntry['tone'],
): CombatLogEntry => ({
  id: `${turn}-${now()}-${Math.random().toString(36).slice(2, 7)}`,
  text,
  type,
  tone,
  turn,
})

const newVfxEvent = (event: Omit<VfxEvent, 'id' | 'timestamp'>): VfxEvent => ({
  ...event,
  id: `${now()}-${Math.random().toString(36).slice(2, 7)}`,
  timestamp: now(),
})

// One source of truth for the warband: the saved selection if there is one,
// the starter five only on a genuinely fresh save. A saved-but-broken
// selection is kept as-is (possibly empty) and reported, never replaced.
const storedWarband = readStoredWarband()
const initialDraft = storedWarband.status === 'empty' ? starterTeam() : storedWarband.champions
const initialValidation =
  storedWarband.status === 'invalid'
    ? { valid: false, reason: storedWarband.reason }
    : validateWarband(initialDraft, useProfileStore.getState().unlockedChampions)

export const useGameStore = create<GameStore>((set, get) => ({
  // Screen
  screen: 'MAIN_MENU',
  setScreen: (s) => set({ screen: s }),

  // Draft
  draft: initialDraft,
  setDraft: (d) => {
    set({ draft: d })
    writeStoredWarband(d)
    get().validateDraft()
  },
  assignChampion: (defId, col) => {
    const def = CHAMPION_DEFS.find((d) => d.id === defId)
    if (!def || col < 0 || col > 4) return
    if (!useProfileStore.getState().unlockedChampions.includes(defId)) return
    set((draftState) => {
      const next = draftState.draft.map((c) => ({ ...c }))
      const existingIdx = next.findIndex((c) => c.id === defId)
      const occupantIdx = next.findIndex((c) => c.col === col)

      if (existingIdx >= 0) {
        const existing = next[existingIdx]
        if (existing.col === col) return { draft: draftState.draft }
        if (occupantIdx >= 0) {
          // Swap columns with the champion currently holding the target column.
          const occupant = next[occupantIdx]
          const oldCol = existing.col
          existing.col = col
          occupant.col = oldCol
        } else {
          // Move into an empty column.
          existing.col = col
        }
        return { draft: next }
      }

      const champ = makeChampion(def, col)
      if (occupantIdx >= 0) next[occupantIdx] = champ
      else next.push(champ)
      return { draft: next }
    })
    writeStoredWarband(get().draft)
    get().validateDraft()
  },
  clearSlot: (col) => {
    set((draftState) => ({
      draft: draftState.draft.filter((c) => c.col !== col),
    }))
    writeStoredWarband(get().draft)
    get().validateDraft()
  },
  swapSlots: (colA, colB) => {
    set((draftState) => {
      const next = draftState.draft.map((c) => ({ ...c }))
      const a = next.find((c) => c.col === colA)
      const b = next.find((c) => c.col === colB)
      if (a && b) {
        a.col = colB
        b.col = colA
      }
      return { draft: next }
    })
    writeStoredWarband(get().draft)
    get().validateDraft()
  },
  autoFillDraft: () => {
    set({ draft: starterTeam() })
    writeStoredWarband(get().draft)
    get().validateDraft()
  },
  clearDraft: () => {
    set({ draft: [] })
    writeStoredWarband([])
    get().validateDraft()
  },
  draftValidation: initialValidation,
  validateDraft: () => {
    // Unlocked-only is enforced here: a profile/cloud load can change the
    // roster, and the selection is re-checked instead of silently falling back.
    set({ draftValidation: validateWarband(get().draft, useProfileStore.getState().unlockedChampions) })
  },

  // Match
  state: null,
  matchStarted: false,
  startMatch: (p1Team, p2Team) => {
    soundEngine.setBossMode(false)
    const p1Valid = validateTeam(p1Team)
    const p2Valid = validateTeam(p2Team)
    if (!p1Valid.valid || !p2Valid.valid) {
      throw new Error('Invalid team supplied to startMatch')
    }
    const initial = createInitialState(applyOaths(p1Team), p2Team)
    set({
      state: initial,
      matchStarted: true,
      screen: 'BATTLE',
      selectedAttackerCol: null,
      hoveredTargetCol: null,
      preview: null,
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
      log: [newLogEntry('The warbands deploy.', 'system', 1, 'neutral')],
      vfxQueue: [],
      aiThinking: false,
      activeStageId: null,
      pendingStageId: null,
      lastReward: null,
      rewardClaimed: false,
      inRun: false,
    })
  },
  quickSkirmish: () => {
    // Skirmish uses the same picked warband as the campaign. If it is not
    // legal the draft opens with the reason instead of quietly using starters.
    const selection = validateWarband(
      get().draft,
      useProfileStore.getState().unlockedChampions,
    )
    if (!selection.valid) {
      set({ draftValidation: selection, screen: 'WARBAND_DRAFT', pendingStageId: null })
      return
    }
    get().startMatch(
      get().draft.map((c) => ({ ...c })),
      enemyWarband(),
    )
  },
  rematch: () => {
    const { activeStageId, draft } = get()
    if (activeStageId) {
      get().startStage(activeStageId)
      return
    }
    const p1 = draft.map((c) => ({ ...c }))
    const p1Valid = validateTeam(p1)
    if (!p1Valid.valid) {
      get().returnToDraft()
      return
    }
    get().startMatch(p1, enemyWarband())
  },
  returnToDraft: () => {
    const stageId = get().activeStageId
    set({
      state: null,
      matchStarted: false,
      screen: 'WARBAND_DRAFT',
      selectedAttackerCol: null,
      hoveredTargetCol: null,
      preview: null,
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
      aiThinking: false,
      log: [],
      vfxQueue: [],
      activeStageId: null,
      pendingStageId: stageId ?? get().pendingStageId,
      lastReward: null,
      rewardClaimed: false,
      inRun: false,
    })
    get().validateDraft()
  },
  returnToMenu: () => {
    set({
      state: null,
      matchStarted: false,
      screen: 'MAIN_MENU',
      selectedAttackerCol: null,
      hoveredTargetCol: null,
      preview: null,
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
      aiThinking: false,
      log: [],
      vfxQueue: [],
      activeStageId: null,
      pendingStageId: null,
      lastReward: null,
      rewardClaimed: false,
      inRun: false,
    })
  },

  // Campaign
  activeStageId: null,
  pendingStageId: null,
  arenaId: 'salt-throne',
  setArena: (arena) => set({ arenaId: arena }),
  lastReward: null,
  rewardClaimed: false,
  setPendingStage: (stageId) => set({ pendingStageId: stageId }),
  startStage: (stageId) => {
    const stage = getStage(stageId)
    if (!stage) return
    const draft = get().draft.map((c) => ({ ...c }))
    const selection = validateWarband(
      draft,
      useProfileStore.getState().unlockedChampions,
    )
    if (!selection.valid) {
      set({ pendingStageId: stageId, screen: 'WARBAND_DRAFT', draftValidation: selection })
      return
    }

    const bonus = stageEnemyBonus(stage)
    const enemy = stage.enemy.map((id, col) => {
      const def = CHAMPION_DEFS.find((d) => d.id === id)
      if (!def) throw new Error(`Campaign stage ${stageId} references unknown champion ${id}`)
      const champ = makeChampion(def, col)
      champ.hp += bonus.hp
      champ.maxHp += bonus.hp
      champ.atk += bonus.atk
      if (stage.boss?.championId === id) {
        champ.name = stage.boss.title
        champ.hp += stage.boss.bonusHp
        champ.maxHp += stage.boss.bonusHp
        champ.atk += stage.boss.bonusAtk
      }
      return champ
    })

    const mutator = mutatorById(stage.mutator)
    const playerTeam = mutator ? applyCampaignMutator(draft, mutator, 'player') : draft
    const enemyTeam = mutator ? applyCampaignMutator(enemy, mutator, 'enemy') : enemy
    get().startMatch(playerTeam, enemyTeam)
    set({ activeStageId: stageId, arenaId: stage.arena ?? 'salt-throne' })
    if (mutator?.noParley) {
      const started = get().state
      if (started) {
        set({
          state: { ...started, parleyAvailable: false, parleyUsed: true },
          parleyPhase: false,
        })
      }
    }
    soundEngine.setBossMode(Boolean(stage.boss))
    soundEngine.setScene(stage.boss ? 'boss' : 'battle')
    get().addLog({
      text: `The Salt Road · ${stage.name}${stage.boss ? ' — boss' : ''}`,
      type: 'system',
      turn: 1,
      tone: 'neutral',
    })
    get().addLog({
      text: `“${stage.quote}”`,
      type: 'system',
      turn: 1,
      tone: 'neutral',
    })
    if (mutator) {
      get().addLog({
        text: `Condition · ${mutator.name} — ${mutator.text}`,
        type: 'system',
        turn: 1,
        tone: 'neutral',
      })
    }
  },
  returnToCampaign: () => {
    set({
      state: null,
      matchStarted: false,
      screen: 'CAMPAIGN',
      selectedAttackerCol: null,
      hoveredTargetCol: null,
      preview: null,
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
      aiThinking: false,
      log: [],
      vfxQueue: [],
      activeStageId: null,
      pendingStageId: null,
      lastReward: null,
      rewardClaimed: false,
      inRun: false,
    })
  },
  claimStageReward: () => {
    const { state, rewardClaimed, activeStageId } = get()
    if (!state?.gameOver || rewardClaimed) return null
    const won = state.winner === 'p1'
    if (get().inRun) {
      const spoils = useRunStore.getState().finishBattle(won)
      const summary = useProfileStore.getState().recordBattle({
        won,
        baseXp: spoils.xp,
        baseBrass: spoils.brass,
      })
      set({ rewardClaimed: true, lastReward: summary })
      return summary
    }
    const stage = getStage(activeStageId)
    const summary = useProfileStore.getState().recordBattle({
      stageId: stage?.id,
      won,
      baseXp: stage?.reward.xp ?? 30,
      baseBrass: stage?.reward.brass ?? 8,
      firstClearXp: stage?.firstClear.xp,
      firstClearBrass: stage?.firstClear.brass,
    })
    set({ rewardClaimed: true, lastReward: summary })
    if (summary.brass > 0) window.setTimeout(() => soundEngine.play('coin'), 360)
    if (stage && won && summary.firstClear) {
      const profile = useProfileStore.getState()
      profile.addGems(4 + stage.level, 'stage-first-clear')
      profile.grantChampions(championIdsUnlockedByStage(stage.id))
    }
    return summary
  },
  abandonRunBattle: () => {
    useRunStore.getState().finishBattle(false)
    get().returnToRun()
  },

  // Run mode
  inRun: false,
  startRunBattle: () => {
    const run = useRunStore.getState()
    if (!run.active) return
    const warband = run.warband.map((entry) => {
      const def = CHAMPION_DEFS.find((d) => d.id === entry.defId) ?? CHAMPION_DEFS[0]
      return makeChampion(def, entry.col)
    })
    // A run's warband is locked in when the run starts; it is validated here
    // against the roster and the cap but never swapped for the starter five.
    if (
      !validateWarband(warband, useProfileStore.getState().unlockedChampions).valid ||
      !validateTeam(warband.map((c) => ({ ...c }))).valid
    ) {
      return
    }

    const seed = run.seed + run.depth * 7919
    const player = applyRunRelics(warband, run.relics, seed)
    const enemy = applyRunHexes(
      makeRunEnemy(run.depth, nextRunSeed(seed)),
      run.relics,
      seed + 13,
    )
    get().startMatch(player, enemy)
    set({ inRun: true })
    useRunStore.setState({ status: 'marching' })
    soundEngine.setBossMode(isBossDepth(run.depth))
    soundEngine.setScene(isBossDepth(run.depth) ? 'boss' : 'battle')

    const encounter = RUN_ENCOUNTERS[Math.min(RUN_ENCOUNTERS.length - 1, run.depth - 1)]
    get().addLog({
      text: `Salt Road Run · ${encounter.name}`,
      type: 'system',
      turn: 1,
      tone: 'neutral',
    })
    get().addLog({
      text: `“${encounter.lore}”`,
      type: 'system',
      turn: 1,
      tone: 'neutral',
    })
  },
  returnToRun: () => {
    set({
      state: null,
      matchStarted: false,
      screen: 'RUN',
      selectedAttackerCol: null,
      hoveredTargetCol: null,
      preview: null,
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
      aiThinking: false,
      log: [],
      vfxQueue: [],
      activeStageId: null,
      pendingStageId: null,
      lastReward: null,
      rewardClaimed: false,
      inRun: false,
    })
  },

  // Selection / hover
  selectedAttackerCol: null,
  hoveredTargetCol: null,
  preview: null,
  selectAttacker: (col) => {
    if (col === null) {
      set({ selectedAttackerCol: null, hoveredTargetCol: null, preview: null })
      return
    }
    const { state, screen } = get()
    if (!state || screen !== 'BATTLE') return
    if (state.activePlayer !== 'p1' || state.gameOver) return
    const champ = state.p1.find((c) => c.col === col && c.alive)
    if (!champ) return
    if (champ.winded) return
    set({ selectedAttackerCol: col, hoveredTargetCol: null, preview: null })
    get().recomputePreview()
  },
  setHoverTarget: (col) => {
    set({ hoveredTargetCol: col })
    get().recomputePreview()
  },
  recomputePreview: () => {
    const { state, selectedAttackerCol, hoveredTargetCol, screen } = get()
    if (
      !state ||
      screen !== 'BATTLE' ||
      state.activePlayer !== 'p1' ||
      selectedAttackerCol === null ||
      hoveredTargetCol === null
    ) {
      set({ preview: null })
      return
    }
    const preview = computeAttackPreview(state, selectedAttackerCol, hoveredTargetCol)
    set({ preview: preview.valid ? preview : null })
  },

  // Apply beginTurn transitions (exposed->winded, winded->ready, soft-lock clear, parley setup)
  startTurn: (currentState: GameState) => {
    const { state: turnedState, messages } = beginTurn(currentState)
    set({ state: turnedState })
    const tone: CombatLogEntry['tone'] =
      turnedState.activePlayer === 'p1' ? 'player' : 'enemy'
    messages.forEach((m) => {
      get().addLog({ text: m, type: 'system', turn: turnedState.turn, tone })
    })
    return turnedState
  },

  // Player performs an attack
  performPlayerAttack: (attackerCol: number, targetCol: number) => {
    const { state } = get()
    if (!state) return
    if (state.activePlayer !== 'p1') return
    if (state.gameOver) return
    if (state.parleyAvailable && !state.parleyUsed) return

    const attacker = state.p1.find((c) => c.col === attackerCol)
    const target = state.p2.find((c) => c.col === targetCol)
    if (!attacker || !target) return

    const { result, newState } = resolveAttack(state, attackerCol, targetCol)
    if (!result.valid) return

    const isDirect = attackerCol === targetCol
    const nextTarget = newState.p2.find((c) => c.id === target.id)
    const targetDied = nextTarget ? !nextTarget.alive : result.targetDies
    const extraDamage = Math.max(0, target.hp - (nextTarget?.hp ?? 0) - result.damage)
    const turnedState = get().startTurn(newState)
    set({
      state: turnedState,
      selectedAttackerCol: null,
      hoveredTargetCol: null,
      preview: null,
    })

    get().addLog({
      text: `${attacker.name} ${isDirect ? 'clashes directly with' : 'strikes'} ${target.name} for ${result.damage} damage${targetDied ? ' — LETHAL' : ''}.`,
      type: 'attack',
      turn: turnedState.turn,
      tone: 'player',
    })
    if (extraDamage > 0) {
      get().addLog({
        text: `${attacker.name}'s brand sears ${target.name} for ${extraDamage} damage${targetDied ? ' — LETHAL' : ''}.`,
        type: 'ability',
        turn: turnedState.turn,
        tone: 'player',
      })
    }
    if (targetDied) {
      get().addLog({
        text: `${target.name} falls to the grave.`,
        type: 'death',
        turn: turnedState.turn,
        tone: 'player',
      })
    }
    get().emitAttackEffects({
      attacker,
      target,
      result,
      prevState: state,
      nextState: newState,
      isDirect,
      owner: 'p1',
    })
  },

  // Parley
  parleyPhase: false,
  parleyChoice: null,
  parleyFirstCol: null,
  parleySecondCol: null,
  startParley: () => {
    set({ parleyPhase: true, parleyChoice: null, parleyFirstCol: null, parleySecondCol: null })
    get().addLog({
      text: 'Opening Parley: swap two allies or grant Guarded.',
      type: 'parley',
      turn: get().state?.turn ?? 1,
      tone: 'neutral',
    })
  },
  setParleyChoice: (c) => set({ parleyChoice: c }),
  setParleyFirstCol: (col) => set({ parleyFirstCol: col }),
  setParleySecondCol: (col) => set({ parleySecondCol: col }),
  confirmParley: () => {
    const { state, parleyChoice, parleyFirstCol, parleySecondCol } = get()
    if (!state) return
    let next: GameState
    if (parleyChoice === 'swap' && parleyFirstCol !== null && parleySecondCol !== null) {
      const swapped = executeParleySwap(state, parleyFirstCol, parleySecondCol)
      if (!swapped.valid) return
      next = swapped.state
    } else if (parleyChoice === 'guarded' && parleyFirstCol !== null) {
      const guarded = executeParleyGuarded(state, parleyFirstCol)
      if (!guarded.valid) return
      next = guarded.state
    } else {
      return
    }
    set({
      state: next,
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
    })
    get().addLog({
      text: `Opening Parley resolved: ${parleyChoice === 'swap' ? 'Allies swap columns.' : 'GUARDED granted to an ally.'}`,
      type: 'parley',
      turn: next.turn,
      tone: 'player',
    })
  },
  cancelParley: () => {
    const { state } = get()
    if (!state) return
    set({
      state: { ...state, parleyUsed: true, parleyAvailable: false },
      parleyPhase: false,
      parleyChoice: null,
      parleyFirstCol: null,
      parleySecondCol: null,
    })
  },

  // Log & VFX
  log: EMPTY_LOG,
  addLog: (entry) =>
    set((s) => ({ log: [...s.log, newLogEntry(entry.text, entry.type, entry.turn, entry.tone)].slice(-60) })),
  vfxQueue: [],
  pushVfx: (event) => set((s) => ({ vfxQueue: [...s.vfxQueue, newVfxEvent(event)] })),
  shiftVfx: () => set((s) => ({ vfxQueue: s.vfxQueue.slice(1) })),
  clearVfx: () => set({ vfxQueue: [] }),

  emitAttackEffects: ({ attacker, target, result, prevState, nextState, isDirect, owner }) => {
    const pushVfx = get().pushVfx
    const opp: PlayerId = owner === 'p1' ? 'p2' : 'p1'
    const nextTarget = nextState[opp].find((c) => c.id === target.id)
    const targetDied = nextTarget ? !nextTarget.alive : result.targetDies
    // Compare actual post-ability HP loss with the resolved base hit so extra
    // riders (Vael's Ash Brand) can be shown as their own follow-up number.
    const totalLoss = Math.max(0, target.hp - (nextTarget?.hp ?? 0))
    const extraDamage = Math.max(0, totalLoss - result.damage)
    const ability = attacker.star >= 4 && attacker.cooldown <= 0

    let movedToCol: number | undefined
    if (
      nextTarget &&
      nextTarget.alive &&
      attacker.id === 'khorvath-chain-binder' &&
      nextTarget.col !== target.col
    ) {
      movedToCol = nextTarget.col
    }

    const followUps: Array<Omit<VfxEvent, 'id' | 'timestamp'>> = []

    // Newly granted Guarded (Orin Salt-Bearer, Lady Genevieve, Maeg, parley).
    for (const side of ['p1', 'p2'] as const) {
      for (const c of nextState[side]) {
        const before = prevState[side].find((b) => b.id === c.id)
        if (c.alive && c.guarded && before && !before.guarded) {
          followUps.push({
            type: 'guarded',
            targetCol: c.col,
            owner: side,
            targetId: c.id,
            targetStar: c.star,
            sourceId: attacker.id,
            delayMs: 260,
          })
        }
      }
    }

    // Any ally healed by the strike (Sister's passive, Abbot Marcus, Aurelia…).
    for (const c of nextState[owner]) {
      const before = prevState[owner].find((b) => b.id === c.id)
      if (before && c.alive && c.hp > before.hp) {
        followUps.push({
          type: 'heal-bloom',
          targetCol: c.col,
          owner,
          targetId: c.id,
          targetStar: c.star,
          sourceId: attacker.id,
          amount: c.hp - before.hp,
          text: attacker.id === 'sister-hollow-tooth' ? 'Grave Bloom' : 'Mending',
          delayMs: 240,
        })
      }
    }

    // Any newly marked EXPOSED enemy, excluding the champion already showing
    // the main damage readout (their status chip carries the EXPOSED state).
    for (const c of nextState[opp]) {
      const before = prevState[opp].find((b) => b.id === c.id)
      if (before && c.alive && c.exposed && !before.exposed && c.id !== target.id) {
        followUps.push({
          type: 'eclipse-mark',
          targetCol: c.col,
          owner: opp,
          targetId: c.id,
          targetStar: c.star,
          sourceId: attacker.id,
          text: attacker.id === 'solvane-eclipse-bell' ? 'Exposed · Eclipse' : 'Exposed',
          delayMs: 240,
        })
      }
    }

    // Splash damage beside the target (cleave abilities).
    for (const c of nextState[opp]) {
      if (c.id === target.id) continue
      const before = prevState[opp].find((b) => b.id === c.id)
      if (!before) continue
      const loss = before.hp - c.hp
      if (loss > 0) {
        followUps.push({
          type: 'splash',
          targetCol: c.col,
          owner,
          targetId: c.id,
          targetStar: c.star,
          sourceId: attacker.id,
          damage: loss,
          lethal: !c.alive,
          delayMs: 200,
        })
        if (!c.alive) {
          followUps.push({ type: 'grave', targetCol: c.col, owner, delayMs: 320 })
        }
      }
    }

    pushVfx({
      type: isDirect ? 'direct-clash' : 'cross-strike',
      targetCol: target.col,
      attackerCol: attacker.col,
      owner,
      damage: result.damage,
      lethal: targetDied,
      attackerId: attacker.id,
      attackerStar: attacker.star,
      targetId: target.id,
      targetStar: target.star,
      guardedHit: target.guarded,
      ability,
      extraDamage: extraDamage > 0 ? extraDamage : undefined,
      movedToCol,
      graveCount: nextState.graves.length,
    })
    if (targetDied) {
      pushVfx({ type: 'grave', targetCol: target.col, owner, delayMs: 160 })
    }
    followUps.forEach(pushVfx)
    if (result.softLockCleared) pushVfx({ type: 'screen-shake' })

    // Sound cues: direct blows ring heavier; signature abilities get the cast stamp.
    soundEngine.play(isDirect ? 'directClash' : 'crossStrike')
    if (target.guarded) {
      window.setTimeout(() => soundEngine.play('guardBreak'), 90)
    }
    if (targetDied) {
      soundEngine.play('lethalImpact')
    }
    if (attacker.id === 'solvane-eclipse-bell' && isDirect && ability) {
      window.setTimeout(() => soundEngine.play('eclipseToll'), 90)
    } else if (
      ability &&
      attacker.star >= 4 &&
      (extraDamage > 0 ||
        movedToCol !== undefined ||
        followUps.some(
          (e) =>
            e.type === 'guarded' ||
            e.type === 'heal-bloom' ||
            e.type === 'eclipse-mark' ||
            e.type === 'splash',
        ))
    ) {
      window.setTimeout(() => soundEngine.play('abilityCast'), 110)
    }
    if (targetDied) {
      window.setTimeout(() => soundEngine.play('graveFormed'), 300)
    }
  },

  // AI
  aiThinking: false,
  runAITurn: async () => {
    let { state, aiThinking } = get()
    if (!state || aiThinking) return
    if (get().screen !== 'BATTLE') return
    if (state.activePlayer !== 'p2' || state.gameOver) return

    set({ aiThinking: true })
    await delay(760)
    state = get().state
    if (!state || state.gameOver || state.activePlayer !== 'p2' || get().screen !== 'BATTLE') {
      set({ aiThinking: false })
      return
    }

    // Opening Parley for the AI (second player) on its first turn.
    if (state.parleyAvailable && !state.parleyUsed) {
      const myChamps = state.p2.filter((c) => c.alive).sort((a, b) => a.hp - b.hp)
      if (myChamps.length >= 1) {
        const target = myChamps[0]
        const guarded = executeParleyGuarded(state, target.col)
        if (guarded.valid) {
          set({ state: guarded.state, aiThinking: false })
          get().addLog({
            text: `Opening Parley — the enemy grants GUARDED to ${target.name}.`,
            type: 'parley',
            turn: guarded.state.turn,
            tone: 'enemy',
          })
          get().pushVfx({
            type: 'guarded',
            targetCol: target.col,
            owner: 'p2',
            targetId: target.id,
            targetStar: target.star,
            sourceId: 'opening-parley',
          })
          soundEngine.play('parleyHorn')
          return
        }
      }
      set({ state: { ...state, parleyUsed: true, parleyAvailable: false }, aiThinking: false })
      return
    }

    const move = chooseAIMove(state, useProfileStore.getState().botDifficulty)
    const attacker = move.kind === 'attack' && move.attackerCol != null ? state.p2.find((c) => c.col === move.attackerCol && c.alive) : undefined
    const target = move.kind === 'attack' && move.targetCol != null ? state.p1.find((c) => c.col === move.targetCol && c.alive) : undefined
    if (
      move.kind !== 'attack' ||
      move.attackerCol == null ||
      move.targetCol == null ||
      !attacker ||
      !target
    ) {
      // No legal attack exists (every living enemy champion is winded, etc.).
      // Pass the turn through beginTurn so the player is never soft-locked.
      const passed = get().startTurn(passTurn(state))
      set({ state: passed, aiThinking: false })
      get().addLog({
        text: 'The enemy warband holds its ground and yields the initiative.',
        type: 'system',
        turn: passed.turn,
        tone: 'enemy',
      })
      return
    }

    const isDirect = move.attackerCol === move.targetCol
    const { result, newState } = resolveAttack(state, move.attackerCol, move.targetCol)
    if (!result.valid) {
      const passed = get().startTurn(passTurn(state))
      set({ state: passed, aiThinking: false })
      return
    }
    const nextTarget = newState.p1.find((c) => c.id === target.id)
    const targetDied = nextTarget ? !nextTarget.alive : result.targetDies
    const extraDamage = Math.max(0, target.hp - (nextTarget?.hp ?? 0) - result.damage)
    const turnedState = get().startTurn(newState)
    set({ state: turnedState, aiThinking: false })

    get().addLog({
      text: `Enemy ${attacker.name} ${isDirect ? 'clashes directly with' : 'strikes'} ${target.name} for ${result.damage} damage${targetDied ? ' — LETHAL' : ''}.`,
      type: 'attack',
      turn: turnedState.turn,
      tone: 'enemy',
    })
    if (extraDamage > 0) {
      get().addLog({
        text: `Enemy ${attacker.name}'s brand sears ${target.name} for ${extraDamage} damage${targetDied ? ' — LETHAL' : ''}.`,
        type: 'ability',
        turn: turnedState.turn,
        tone: 'enemy',
      })
    }
    if (targetDied) {
      get().addLog({
        text: `${target.name} falls to the grave.`,
        type: 'death',
        turn: turnedState.turn,
        tone: 'enemy',
      })
    }
    get().emitAttackEffects({
      attacker,
      target,
      result,
      prevState: state,
      nextState: newState,
      isDirect,
      owner: 'p2',
    })
  },

  // Utils
  get playerTeam() {
    const { state } = get()
    return state ? state.p1 : []
  },
  get enemyTeam() {
    const { state } = get()
    return state ? state.p2 : []
  },
  isPlayerTurn: () => {
    const { state } = get()
    return state ? state.activePlayer === 'p1' : false
  },
}))

/**
 * Applies the persistent Warband Oath bonuses to the player's deployed team.
 * Stars never change, so team validation still runs on the base champions.
 */
// A cloud/profile load can add unlocks after the warband was restored from
// storage. Re-validate then so the March button reflects the live roster.
useProfileStore.subscribe((state, previous) => {
  if (state.unlockedChampions === previous.unlockedChampions) return
  useGameStore.getState().validateDraft()
})

function applyOaths(team: Champion[]): Champion[] {
  const rank = useProfileStore.getState().oathRank
  const { hp, atk } = oathBonuses(rank)
  if (hp === 0 && atk === 0) return team
  return team.map((c) => ({
    ...c,
    hp: c.hp + hp,
    maxHp: c.maxHp + hp,
    atk: c.atk + atk,
  }))
}
