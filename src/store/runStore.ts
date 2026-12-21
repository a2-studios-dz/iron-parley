/**
 * Persistent state for a Salt Road Run.
 * The run survives restarts; battles are fought through gameStore, which reads
 * this store to build the warband and report the result back.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { RUN_LENGTH, runRelicChoices, runSpoils, nextRunSeed, RUN_RELICS } from '../data/run'

export interface RunWarbandEntry {
  defId: string
  col: number
}

export type RunStatus = 'idle' | 'marching' | 'reward' | 'victory' | 'defeat'

export interface RunSpoils {
  brass: number
  xp: number
}

interface RunState {
  active: boolean
  seed: number
  depth: number
  relics: string[]
  warband: RunWarbandEntry[]
  choices: string[]
  status: RunStatus
  lastSpoils: RunSpoils | null
  startRun: (warband: RunWarbandEntry[]) => void
  chooseRelic: (id: string | null) => void
  finishBattle: (won: boolean) => RunSpoils
  abandonRun: () => void
}

const INITIAL = {
  active: false,
  seed: 1,
  depth: 1,
  relics: [] as string[],
  warband: [] as RunWarbandEntry[],
  choices: [] as string[],
  status: 'idle' as RunStatus,
  lastSpoils: null as RunSpoils | null,
}

export const useRunStore = create<RunState>()(
  persist(
    (set, get) => ({
      ...INITIAL,

      startRun: (warband) =>
        set({
          active: true,
          seed: (Date.now() % 2147483647) >>> 0,
          depth: 1,
          relics: [],
          warband,
          choices: [],
          status: 'idle',
          lastSpoils: null,
        }),

      chooseRelic: (id) => {
        const { status, choices, relics, depth } = get()
        if (status !== 'reward') return
        set({
          relics: id && choices.includes(id) ? [...relics, id] : relics,
          depth: Math.min(RUN_LENGTH, depth + 1),
          choices: [],
          status: 'idle',
        })
      },

      finishBattle: (won) => {
        const { depth, seed, relics, status } = get()
        if (status !== 'marching') {
          return { brass: 0, xp: 0 }
        }
        const spoils = runSpoils(depth, won)
        if (!won) {
          set({ status: 'defeat', lastSpoils: spoils })
          return spoils
        }
        if (depth >= RUN_LENGTH) {
          const bonus = relics.reduce(
            (sum, id) => sum + (RUN_RELICS.find((r) => r.id === id)?.brass ?? 0),
            0,
          )
          const finalSpoils = { brass: spoils.brass + bonus, xp: spoils.xp }
          set({ status: 'victory', lastSpoils: finalSpoils })
          return finalSpoils
        }
        set({
          status: 'reward',
          choices: runRelicChoices(nextRunSeed(seed + depth * 101), relics),
          lastSpoils: spoils,
        })
        return spoils
      },

      abandonRun: () => set({ ...INITIAL }),
    }),
    {
      name: 'iron-parley-run-v1',
      version: 1,
      partialize: (s) => ({
        active: s.active,
        seed: s.seed,
        depth: s.depth,
        relics: s.relics,
        warband: s.warband,
        choices: s.choices,
        status: s.status,
        lastSpoils: s.lastSpoils,
      }),
    },
  ),
)
