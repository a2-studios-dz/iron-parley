/**
 * Equipped cosmetics cache.
 * Server-owned inventory, cached locally so the equipped banner still shows
 * when the backend is offline.
 */

import { create } from 'zustand'
import { apiBase } from '../api/base'
import { currentPlayerKey } from './pvpStore'

const CACHE_KEY = 'iron-parley-cosmetics-cache'

const readCache = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

const writeCache = (equipped: Record<string, string>) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(equipped))
  } catch {
    // storage unavailable
  }
}

interface CosmeticsState {
  equipped: Record<string, string>
  owned: string[]
  loaded: boolean
  load: () => Promise<void>
  equip: (slot: string, itemId: string) => Promise<boolean>
}

export const useCosmeticsStore = create<CosmeticsState>((set, get) => ({
  equipped: readCache(),
  owned: [],
  loaded: false,

  load: async () => {
    try {
      const key = currentPlayerKey()
      const res = await fetch(`${apiBase()}/cosmetics?playerKey=${encodeURIComponent(key)}`)
      if (!res.ok) return
      const data = (await res.json()) as {
        owned: Array<{ id: string }>
        equipped: Record<string, string>
      }
      writeCache(data.equipped)
      set({ equipped: data.equipped, owned: data.owned.map((o) => o.id), loaded: true })
    } catch {
      // offline: keep the cached banner
    }
  },

  equip: async (slot, itemId) => {
    try {
      const key = currentPlayerKey()
      const res = await fetch(`${apiBase()}/cosmetics/equip`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ playerKey: key, slot, itemId }),
      })
      if (!res.ok) return false
      const equipped = { ...get().equipped, [slot]: itemId }
      writeCache(equipped)
      set({ equipped })
      return true
    } catch {
      return false
    }
  },
}))
