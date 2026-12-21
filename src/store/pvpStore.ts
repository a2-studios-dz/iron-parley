/**
 * Client state for authoritative PvP.
 * The socket is module-scoped; the store holds only serializable state.
 */

import { create } from 'zustand'
import type { GameState } from '@iron-parley/engine'
import type {
  ClientMessage,
  ClockState,
  DraftEntry,
  EmoteId,
  RatingDelta,
  ReplayEvent,
  ServerMessage,
  Side,
} from '@iron-parley/protocol/pvp'
import { useProfileStore } from './profileStore'
import { loadSession } from '../api/cloud'
import { apiBase, wsUrl } from '../api/base'

const KEY_STORAGE = 'iron-parley-player-key'
const RESUME_STORAGE = 'iron-parley-room-resume-v1'

export interface RoomResume {
  code: string
  token: string
}

export function loadRoomResume(): RoomResume | null {
  try {
    const raw = localStorage.getItem(RESUME_STORAGE)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RoomResume
    return parsed?.code && parsed?.token ? parsed : null
  } catch {
    return null
  }
}

export function saveRoomResume(resume: RoomResume | null): void {
  try {
    if (resume) localStorage.setItem(RESUME_STORAGE, JSON.stringify(resume))
    else localStorage.removeItem(RESUME_STORAGE)
  } catch {
    // storage unavailable
  }
}

function playerKey(): string {
  try {
    const existing = localStorage.getItem(KEY_STORAGE)
    if (existing) return existing
    const key = crypto.randomUUID()
    localStorage.setItem(KEY_STORAGE, key)
    return key
  } catch {
    return crypto.randomUUID()
  }
}

/** Stable per-install key used by PvP, live ops and integrity APIs. */
export function currentPlayerKey(): string {
  return playerKey()
}

export type PvpStatus = 'offline' | 'idle' | 'waiting' | 'drafting' | 'battle' | 'ended'

export interface RankProfile {
  rating: number
  tier: string
  tierName: string
  floor: number
  peak: number
  wins: number
  losses: number
  streak: number
}

export interface EmoteEntry {
  id: number
  from: Side
  emote: EmoteId
  name: string
}

interface PvpState {
  connected: boolean
  status: PvpStatus
  name: string
  roomCode: string | null
  players: Array<{ name: string; side: Side | null; connected: boolean; drafted: boolean }>
  you: Side | null
  opponent: string | null
  opponentKey: string
  ranked: boolean
  /** Shared battlefield for both players; set by the room host or first in queue. */
  arena: string
  rank: RankProfile | null
  ratingDelta: RatingDelta | null
  mutator: { id: string; name: string; text: string } | null
  cosmetics: { you: Record<string, string>; opponent: Record<string, string> }
  emotes: EmoteEntry[]
  state: GameState | null
  clock: ClockState | null
  submitted: string[]
  ready: Side[]
  history: ReplayEvent[]
  lastEvent: ReplayEvent | null
  endInfo: { winner: Side | null; reason: string } | null
  message: string
  opponentGraceMs: number | null
  queued: boolean
  connect: (name?: string) => void
  disconnect: () => void
  send: (message: ClientMessage) => void
  createRoom: () => void
  setArena: (arena: string) => void
  joinRoom: (code: string) => void
  queue: () => void
  queueRanked: () => void
  leave: () => void
  friendsRequested: boolean
  requestFriends: () => void
  clearFriendsRequest: () => void
  submitDraft: (entries: DraftEntry[]) => void
  parley: (choice: 'swap' | 'guarded', opts: { colA?: number; colB?: number; col?: number }) => void
  strike: (attackerCol: number, targetCol: number) => void
  emote: (emote: EmoteId) => void
  loadRank: () => Promise<void>
  reportOpponent: (reason: string) => Promise<boolean>
  blockOpponent: () => Promise<boolean>
  concede: () => void
  rematch: () => void
  reset: () => void
}

let socket: WebSocket | null = null

const INITIAL = {
  connected: false,
  status: 'offline' as PvpStatus,
  name: 'Wanderer',
  roomCode: null,
  players: [] as PvpState['players'],
  you: null,
  opponent: null,
  opponentKey: '',
  ranked: false,
  arena: 'salt-throne',
  rank: null,
  ratingDelta: null,
  mutator: null,
  cosmetics: { you: {}, opponent: {} } as { you: Record<string, string>; opponent: Record<string, string> },
  emotes: [] as EmoteEntry[],
  state: null,
  clock: null,
  submitted: [] as string[],
  ready: [] as Side[],
  history: [] as ReplayEvent[],
  lastEvent: null,
  endInfo: null,
  message: 'Not connected',
  opponentGraceMs: null,
  queued: false,
  friendsRequested: false,
}

export const usePvpStore = create<PvpState>((set, get) => ({
  ...INITIAL,

  connect: (name) => {
    if (socket && socket.readyState <= WebSocket.OPEN) return
    const displayName = name ?? get().name
    set({ message: 'Connecting to the duelling table…', name: displayName })
    socket = new WebSocket(wsUrl())
    socket.onopen = () => {
      set({ connected: true, status: 'idle', message: 'Connected · choose a room' })
      const resume = loadRoomResume()
      socket?.send(
        JSON.stringify({
          type: 'hello',
          playerKey: playerKey(),
          name: displayName,
          botDifficulty: useProfileStore.getState().botDifficulty,
          token: loadSession()?.accessToken,
          resume: resume ?? undefined,
        }),
      )
    }
    socket.onmessage = (event: MessageEvent<string>) => {
      let message: ServerMessage
      try {
        message = JSON.parse(event.data) as ServerMessage
      } catch {
        return
      }
      handle(message, set, get)
    }
    socket.onclose = () => {
      set({ connected: false, status: 'offline', message: 'Disconnected from the duelling table' })
    }
    socket.onerror = () => {
      set({ message: 'Could not reach the duelling server' })
    }
  },

  disconnect: () => {
    socket?.close()
    socket = null
    set({ ...INITIAL })
  },

  send: (message) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      set({ message: 'Not connected to the duelling server' })
      return
    }
    socket.send(JSON.stringify(message))
  },

  createRoom: () => get().send({ type: 'create-room', arena: get().arena }),
  setArena: (arena) => set({ arena }),
  joinRoom: (code) => get().send({ type: 'join-room', code: code.trim().toUpperCase() }),
  queue: () => get().send({ type: 'queue', arena: get().arena }),
  queueRanked: () => get().send({ type: 'queue', ranked: true, arena: get().arena }),
  leave: () => {
    get().send({ type: 'leave' })
    saveRoomResume(null)
    set({ status: 'idle', roomCode: null, players: [], you: null, state: null })
  },
  requestFriends: () => set({ friendsRequested: true }),
  clearFriendsRequest: () => set({ friendsRequested: false }),
  submitDraft: (entries) =>
    get().send({
      type: 'draft',
      champions: entries,
      unlocked: useProfileStore.getState().unlockedChampions,
      token: loadSession()?.accessToken,
    }),
  parley: (choice, opts) => get().send({ type: 'parley', choice, ...opts }),
  strike: (attackerCol, targetCol) => get().send({ type: 'strike', attackerCol, targetCol }),
  emote: (emote) => get().send({ type: 'emote', emote }),
  loadRank: async () => {
    try {
      const res = await fetch(
        `${apiBase()}/ranked/profile?playerKey=${encodeURIComponent(playerKey())}`,
      )
      if (!res.ok) return
      const data = (await res.json()) as { profile: RankProfile | null }
      set({ rank: data.profile })
    } catch {
      // offline: ranked display simply stays empty
    }
  },
  reportOpponent: async (reason) => {
    const { opponentKey, roomCode } = get()
    if (!opponentKey) return false
    try {
      const res = await fetch(`${apiBase()}/integrity/report`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reporterKey: playerKey(),
          reportedKey: opponentKey,
          reason,
          matchCode: roomCode ?? undefined,
        }),
      })
      return res.ok
    } catch {
      return false
    }
  },
  blockOpponent: async () => {
    const { opponentKey } = get()
    if (!opponentKey) return false
    try {
      const res = await fetch(`${apiBase()}/integrity/block`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ blockerKey: playerKey(), blockedKey: opponentKey }),
      })
      return res.ok
    } catch {
      return false
    }
  },
  concede: () => get().send({ type: 'concede' }),
  rematch: () => get().send({ type: 'rematch' }),
  reset: () => set({ ...INITIAL }),
}))

function handle(
  message: ServerMessage,
  set: (partial: Partial<PvpState>) => void,
  get: () => PvpState,
): void {
  switch (message.type) {
    case 'welcome':
      set({ name: message.name })
      break
    case 'room': {
      if (message.reconnectToken && message.status !== 'ended') {
        saveRoomResume({ code: message.code, token: message.reconnectToken })
      }
      const away = message.players.filter((p) => !p.connected).length
      set({
        roomCode: message.code,
        status: message.status,
        ranked: message.ranked,
        arena: message.arena ?? get().arena,
        players: message.players,
        you: message.you ?? get().you,
        message:
          message.status === 'waiting'
            ? away > 0
              ? 'Reconnecting… the room is kept for five minutes'
              : 'Waiting room · share the code'
            : message.status === 'drafting'
              ? 'Both warbands mustered · draft'
              : message.status === 'battle'
                ? 'Battle in progress'
                : 'Room engaged',
      })
      break
    }
    case 'draft-start':
      set({ status: 'drafting', message: 'Draft your warband · 19-star cap', submitted: [] })
      break
    case 'draft-state':
      set({ submitted: message.submitted })
      break
    case 'match-start':
      set({
        status: 'battle',
        you: message.you,
        opponent: message.opponent,
        opponentKey: message.opponentKey,
        ranked: message.ranked,
        arena: message.arena ?? get().arena,
        state: message.state,
        clock: message.clock,
        emotes: [],
        ratingDelta: null,
        mutator: message.mutator ?? null,
        cosmetics: message.cosmetics ?? { you: {}, opponent: {} },
        message: message.ranked ? 'Ranked match begins' : 'The match begins',
      })
      break
    case 'state':
      set({ state: message.state, clock: message.clock, lastEvent: message.event ?? get().lastEvent })
      break
    case 'clock':
      set({ clock: message.clock })
      break
    case 'reject':
      set({ message: `Refused · ${message.reason}` })
      break
    case 'match-end':
      set({
        status: 'ended',
        endInfo: { winner: message.winner, reason: message.reason },
        message:
          message.winner === null
            ? 'The match ends'
            : `${message.winner === get().you ? 'Victory' : 'Defeat'} · ${message.reason}`,
      })
      break
    case 'rematch-state':
      set({ ready: message.ready })
      break
    case 'history':
      set({ history: message.events })
      break
    case 'opponent-left':
      set({ opponentGraceMs: message.graceMs, message: 'Opponent disconnected · grace period' })
      break
    case 'opponent-back':
      set({ opponentGraceMs: null, message: 'Opponent reconnected' })
      break
    case 'queue-status':
      set({
        queued: message.waiting,
        message: message.waiting
          ? 'Seeking an opponent… a labeled AI joins if none arrive'
          : 'Match found',
      })
      break
    case 'emote': {
      if (useProfileStore.getState().autoMuteEmotes) break
      const entry: EmoteEntry = {
        id: Date.now() + Math.random(),
        from: message.from,
        emote: message.emote,
        name: message.name,
      }
      set({ emotes: [...get().emotes.slice(-2), entry] })
      window.setTimeout(() => {
        const remaining = usePvpStore.getState().emotes.filter((e) => e.id !== entry.id)
        usePvpStore.setState({ emotes: remaining })
      }, 2600)
      break
    }
    case 'rating-update': {
      const prev = get().rank
      set({
        ratingDelta: message.you,
        rank: {
          rating: message.you.rating,
          tier: message.you.tier,
          tierName: message.you.tierName,
          floor: message.you.floor,
          peak: Math.max(prev?.peak ?? 0, message.you.rating),
          wins: prev?.wins ?? 0,
          losses: prev?.losses ?? 0,
          streak: prev?.streak ?? 0,
        },
      })
      break
    }
    case 'error':
      set({ message: message.message })
      break
  }
}
