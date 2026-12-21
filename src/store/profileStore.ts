/**
 * Persistent player profile for Iron Parley.
 * XP / level, brass, campaign clears, win streak and the warband oath are
 * saved to localStorage so progress survives closing the game.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { levelFromTotalXp, nextOathRank } from '../engine/progression'
import type { AIDifficulty } from '../engine/aiOpponent'
import { ALL_CHAMPION_IDS, STARTER_CHAMPION_IDS, championGemPrice } from '../data/unlocks'
import { migrateProfileState } from '../lib/profileMigration'
import {
  baselineEconomy,
  clearIntents,
  enqueueIntent,
  list as listIntents,
} from '../lib/economyIntents'

export interface BattleRewardSummary {
  xp: number
  brass: number
  firstClear: boolean
  levelsGained: number
  level: number
  oathRank: number
}

interface RecordBattleArgs {
  stageId?: string
  won: boolean
  baseXp: number
  baseBrass: number
  firstClearXp?: number
  firstClearBrass?: number
}

interface ProfileState {
  totalXp: number
  brass: number
  cleared: string[]
  oathRank: number
  victories: number
  defeats: number
  streak: number
  reduceMotion: boolean
  manualSeen: boolean
  /** 1 = normal, 2 = double speed, 0 = animations off. */
  animationSpeed: 0 | 1 | 2
  textSize: 'standard' | 'large'
  autoMuteEmotes: boolean
  tutorialSeen: boolean
  botDifficulty: AIDifficulty
  language: 'en' | 'fr' | 'ar'
  /** Premium currency; brass is the earned "Gold". */
  gems: number
  unlockedChampions: string[]
  recordBattle: (args: RecordBattleArgs) => BattleRewardSummary
  upgradeOath: () => boolean
  setReduceMotion: (value: boolean) => void
  setAnimationSpeed: (value: 0 | 1 | 2) => void
  setTextSize: (value: 'standard' | 'large') => void
  setAutoMuteEmotes: (value: boolean) => void
  setBotDifficulty: (value: AIDifficulty) => void
  setLanguage: (value: 'en' | 'fr' | 'ar') => void
  addGems: (amount: number, reason?: string) => void
  spendGems: (amount: number) => boolean
  grantChampions: (ids: string[]) => void
  unlockChampion: (id: string) => boolean
  dismissManual: () => void
  dismissTutorial: () => void
  resetProgress: () => void
  /** Merge a cloud save into local progress without ever reducing it. */
  applyCloudProfile: (data: unknown) => void
  /** Adopt the authoritative server balance after replaying offline intents. */
  adoptServerEconomy: (economy: { gems: number; unlockedChampions: string[] }) => void
  /** Drop an optimistic unlock that the server refused. */
  revertChampionUnlock: (id: string) => void
}

const INITIAL = {
  totalXp: 0,
  brass: 0,
  cleared: [] as string[],
  oathRank: 0,
  victories: 0,
  defeats: 0,
  streak: 0,
  reduceMotion: false,
  manualSeen: false,
  animationSpeed: 1 as 0 | 1 | 2,
  textSize: 'standard' as 'standard' | 'large',
  autoMuteEmotes: true,
  tutorialSeen: false,
  botDifficulty: 'sworn' as AIDifficulty,
  language: 'en' as 'en' | 'fr' | 'ar',
  gems: 0,
  unlockedChampions: [...STARTER_CHAMPION_IDS] as string[],
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set, get) => ({
      ...INITIAL,

      recordBattle: ({ stageId, won, baseXp, baseBrass, firstClearXp = 0, firstClearBrass = 0 }) => {
        const alreadyCleared = stageId ? get().cleared.includes(stageId) : false
        const firstClear = Boolean(won && stageId && !alreadyCleared)

        let xp = won ? baseXp : Math.round(baseXp * 0.25)
        let brass = won ? baseBrass : 0
        if (won && alreadyCleared) {
          // Replays still teach, but pay less.
          xp = Math.round(xp * 0.5)
          brass = Math.round(brass * 0.5)
        }
        if (firstClear) {
          xp += firstClearXp
          brass += firstClearBrass
        }

        const beforeLevel = levelFromTotalXp(get().totalXp).level
        set((s) => ({
          totalXp: s.totalXp + xp,
          brass: s.brass + brass,
          cleared: firstClear && stageId ? [...s.cleared, stageId] : s.cleared,
          victories: s.victories + (won ? 1 : 0),
          defeats: s.defeats + (won ? 0 : 1),
          streak: won ? s.streak + 1 : 0,
        }))
        const after = levelFromTotalXp(get().totalXp)

        return {
          xp,
          brass,
          firstClear,
          levelsGained: after.level - beforeLevel,
          level: after.level,
          oathRank: get().oathRank,
        }
      },

      upgradeOath: () => {
        const next = nextOathRank(get().oathRank)
        if (!next || get().brass < next.cost) return false
        set((s) => ({ brass: s.brass - next.cost, oathRank: s.oathRank + 1 }))
        return true
      },

      setReduceMotion: (value) => set({ reduceMotion: value }),
      setAnimationSpeed: (value) => set({ animationSpeed: value }),
      setTextSize: (value) => set({ textSize: value }),
      setAutoMuteEmotes: (value) => set({ autoMuteEmotes: value }),
      setBotDifficulty: (value) => set({ botDifficulty: value }),
      setLanguage: (value) => set({ language: value }),
      addGems: (amount, reason = 'earn') => {
        const delta = Math.floor(amount)
        if (!Number.isFinite(delta) || delta === 0) return
        set((s) => ({ gems: Math.max(0, s.gems + delta) }))
        // Queued even while online: the cloud replay is the single writer and
        // the intent id makes a retry harmless.
        enqueueIntent({ delta, reason })
      },
      spendGems: (amount) => {
        const cost = Math.floor(amount)
        if (cost <= 0) return true
        if (get().gems < cost) return false
        set((s) => ({ gems: s.gems - cost }))
        enqueueIntent({ delta: -cost, reason: 'spend' })
        return true
      },
      grantChampions: (ids) =>
        set((s) => ({
          unlockedChampions: [...new Set([...s.unlockedChampions, ...ids])],
        })),
      unlockChampion: (id) => {
        const s = get()
        if (s.unlockedChampions.includes(id)) return true
        const price = championGemPrice(id)
        if (price <= 0 || s.gems < price) return false
        set((st) => ({
          gems: st.gems - price,
          unlockedChampions: [...new Set([...st.unlockedChampions, id])],
        }))
        // The spend is an idempotent intent. It replays on the next cloud sync
        // (or immediately from the cloud panel); offline it simply waits.
        enqueueIntent({ delta: -price, reason: 'unlock', championId: id })
        return true
      },
      dismissManual: () => set({ manualSeen: true }),
      dismissTutorial: () => set({ tutorialSeen: true }),

      resetProgress: () => {
        clearIntents()
        set({ ...INITIAL })
      },

      applyCloudProfile: (input) => {
        const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
        const num = (v: unknown) =>
          typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0
        const cleared = Array.isArray(raw.cleared)
          ? raw.cleared.filter((v): v is string => typeof v === 'string')
          : []
        set((s) => ({
          totalXp: Math.max(s.totalXp, num(raw.totalXp)),
          brass: Math.max(s.brass, num(raw.brass)),
          gems: Math.max(s.gems, num(raw.gems)),
          cleared: [...new Set([...s.cleared, ...cleared])].sort(),
          unlockedChampions: [
            ...new Set([
              ...s.unlockedChampions,
              ...(Array.isArray(raw.unlockedChampions)
                ? raw.unlockedChampions.filter((v): v is string => typeof v === 'string')
                : []),
            ]),
          ],
          oathRank: Math.max(s.oathRank, Math.min(5, num(raw.oathRank))),
          victories: Math.max(s.victories, num(raw.victories)),
          defeats: Math.max(s.defeats, num(raw.defeats)),
          streak: Math.max(s.streak, num(raw.streak)),
          manualSeen: s.manualSeen || Boolean(raw.manualSeen),
        }))
      },

      adoptServerEconomy: ({ gems, unlockedChampions }) =>
        set((s) => ({
          // Gems are exact: the server is the only authority for the balance.
          gems: Math.max(0, Math.floor(gems)),
          // Unlocks only ever grow on the client; a refused one is reverted
          // explicitly before this runs.
          unlockedChampions: [...new Set([...s.unlockedChampions, ...unlockedChampions])],
        })),

      revertChampionUnlock: (id) =>
        set((s) => ({ unlockedChampions: s.unlockedChampions.filter((c) => c !== id) })),
    }),
    {
      name: 'iron-parley-profile-v1',
      version: 2,
      migrate: (persisted, version) => migrateProfileState(persisted, version) as never,
      partialize: (s) => ({
        totalXp: s.totalXp,
        brass: s.brass,
        cleared: s.cleared,
        oathRank: s.oathRank,
        victories: s.victories,
        defeats: s.defeats,
        streak: s.streak,
        reduceMotion: s.reduceMotion,
        manualSeen: s.manualSeen,
        animationSpeed: s.animationSpeed,
        textSize: s.textSize,
        autoMuteEmotes: s.autoMuteEmotes,
        tutorialSeen: s.tutorialSeen,
        botDifficulty: s.botDifficulty,
        language: s.language,
        gems: s.gems,
        unlockedChampions: s.unlockedChampions,
      }),
    },
  ),
)

/* ------------------------------------------------------------------ */
/* Save export / import (localStorage is the only store)               */
/* ------------------------------------------------------------------ */

const SAVE_VERSION = 1

/** The local profile in the server's cloud-save shape. */
export function profileSnapshot() {
  const s = useProfileStore.getState()
  return {
    totalXp: s.totalXp,
    brass: s.brass,
    cleared: s.cleared,
    oathRank: s.oathRank,
    victories: s.victories,
    defeats: s.defeats,
    streak: s.streak,
    reduceMotion: s.reduceMotion,
    manualSeen: s.manualSeen,
    animationSpeed: s.animationSpeed,
    textSize: s.textSize,
    autoMuteEmotes: s.autoMuteEmotes,
    gems: s.gems,
    unlockedChampions: s.unlockedChampions,
  }
}

/**
 * Snapshot for /profile/migrate with pending intents undone, so the server is
 * seeded with the pre-intent baseline and the queue is never counted twice.
 */
export function profileSyncSnapshot() {
  const snapshot = profileSnapshot()
  const baseline = baselineEconomy(snapshot.gems, snapshot.unlockedChampions, listIntents())
  return { ...snapshot, ...baseline }
}

/** Serialize the profile to a portable JSON string. */
export function exportProfile(): string {
  const s = useProfileStore.getState()
  return JSON.stringify(
    {
      version: SAVE_VERSION,
      game: 'iron-parley',
      savedAt: new Date().toISOString(),
      totalXp: s.totalXp,
      brass: s.brass,
      cleared: s.cleared,
      oathRank: s.oathRank,
      victories: s.victories,
      defeats: s.defeats,
      streak: s.streak,
      reduceMotion: s.reduceMotion,
      manualSeen: s.manualSeen,
      animationSpeed: s.animationSpeed,
      textSize: s.textSize,
      autoMuteEmotes: s.autoMuteEmotes,
      tutorialSeen: s.tutorialSeen,
      botDifficulty: s.botDifficulty,
      language: s.language,
      gems: s.gems,
      unlockedChampions: s.unlockedChampions,
    },
    null,
    2,
  )
}

/** Restore a profile from an exported save. Returns false on bad data. */
export function importProfile(json: string): boolean {
  try {
    const data = JSON.parse(json) as Record<string, unknown>
    if (data.game !== 'iron-parley' || data.version !== SAVE_VERSION) return false
    const num = (v: unknown, fallback = 0) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback
    const cleared = Array.isArray(data.cleared)
      ? data.cleared.filter((id): id is string => typeof id === 'string')
      : []
    useProfileStore.setState({
      totalXp: num(data.totalXp),
      brass: num(data.brass),
      cleared,
      oathRank: Math.min(5, num(data.oathRank)),
      victories: num(data.victories),
      defeats: num(data.defeats),
      streak: num(data.streak),
      reduceMotion: Boolean(data.reduceMotion),
      manualSeen: Boolean(data.manualSeen),
      animationSpeed: data.animationSpeed === 0 || data.animationSpeed === 2 ? data.animationSpeed : 1,
      textSize: data.textSize === 'large' ? 'large' : 'standard',
      autoMuteEmotes: data.autoMuteEmotes === false ? false : true,
      tutorialSeen: Boolean(data.tutorialSeen),
      botDifficulty:
        data.botDifficulty === 'levy' || data.botDifficulty === 'calamity'
          ? data.botDifficulty
          : 'sworn',
      language: data.language === 'fr' ? 'fr' : data.language === 'ar' ? 'ar' : 'en',
      gems: Math.max(useProfileStore.getState().gems, num(data.gems)),
      unlockedChampions: [
        ...new Set([
          ...useProfileStore.getState().unlockedChampions,
          ...(Array.isArray(data.unlockedChampions)
            ? data.unlockedChampions.filter(
                (id): id is string => typeof id === 'string' && ALL_CHAMPION_IDS.includes(id),
              )
            : []),
        ]),
      ],
    })
    return true
  } catch {
    return false
  }
}
