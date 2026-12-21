/**
 * Cloud session state for the web client.
 * Guest-first, non-blocking: if the server is down the game keeps playing and
 * the local save is untouched.
 */

import { create } from 'zustand'
import { profileSyncSnapshot, useProfileStore } from './profileStore'
import { replayPendingIntents } from '../lib/economyIntents'
import {
  CloudError,
  ensureGuestSession,
  loadSession,
  loginCloud,
  logoutCloud,
  migrateLocalProfile,
  registerCloud,
  type CloudAccount,
} from '../api/cloud'

export type CloudStatus = 'idle' | 'connecting' | 'online' | 'offline'

interface CloudState {
  status: CloudStatus
  account: CloudAccount | null
  lastSync: number | null
  message: string
  init: () => Promise<void>
  retry: () => Promise<void>
  sync: () => Promise<void>
  signIn: (mode: 'register' | 'login', username: string, password: string) => Promise<boolean>
  signOut: () => Promise<void>
}

export const useCloudStore = create<CloudState>((set, get) => ({
  status: 'idle',
  account: null,
  lastSync: null,
  message: 'Local save active',

  init: async () => {
    if (get().status === 'connecting' || get().status === 'online') return
    const existing = loadSession()
    set({
      status: 'connecting',
      account: existing?.account ?? null,
      message: 'Contacting the cloud…',
    })
    try {
      const session = await ensureGuestSession()
      set({ account: session.account })
      const merged = await migrateLocalProfile(session, profileSyncSnapshot())
      useProfileStore.getState().applyCloudProfile(merged.data)
      const outcome = await replayPendingIntents()
      set({
        status: 'online',
        lastSync: Date.now(),
        message: outcome?.refused.length
          ? `${outcome.refused.length} gem purchase${outcome.refused.length === 1 ? '' : 's'} refused · balance restored`
          : outcome?.remaining.length
            ? 'Cloud save synced · gem intents pending'
            : 'Cloud save synced',
      })
    } catch {
      set({
        status: 'offline',
        message: 'Server unavailable · playing locally. Your save is safe.',
      })
    }
  },

  retry: () => get().init(),

  sync: async () => {
    try {
      const session = await ensureGuestSession()
      const merged = await migrateLocalProfile(session, profileSyncSnapshot())
      useProfileStore.getState().applyCloudProfile(merged.data)
      const outcome = await replayPendingIntents()
      set({
        status: 'online',
        account: session.account,
        lastSync: Date.now(),
        message: outcome?.refused.length
          ? `${outcome.refused.length} gem purchase${outcome.refused.length === 1 ? '' : 's'} refused · balance restored`
          : outcome?.remaining.length
            ? 'Cloud save synced · gem intents pending'
            : 'Cloud save synced',
      })
    } catch {
      set({ status: 'offline', message: 'Sync failed · local save kept' })
    }
  },

  signIn: async (mode, username, password) => {
    try {
      const guest = await ensureGuestSession()
      const session =
        mode === 'register'
          ? await registerCloud(guest, { username, password })
          : await loginCloud(username, password)
      set({
        account: session.account,
        status: 'online',
        message: mode === 'register' ? 'Account created' : 'Signed in',
      })
      await get().sync()
      return true
    } catch (err) {
      const code =
        err instanceof CloudError
          ? (err.body as { error?: string } | null)?.error
          : undefined
      set({
        message:
          code === 'username-taken'
            ? 'That username is taken'
            : code === 'invalid-credentials'
              ? 'Username or password is wrong'
              : code === 'username-invalid'
                ? 'Use 2-24 letters, numbers, spaces, dots, dashes or underscores'
                : 'Could not reach the account service',
      })
      return false
    }
  },

  signOut: async () => {
    try {
      await logoutCloud(loadSession())
    } catch {
      // already offline
    }
    set({
      account: null,
      status: 'idle',
      lastSync: null,
      message: 'Signed out · progress stays on this device',
    })
  },
}))
