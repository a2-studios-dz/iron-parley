/** WebSocket protocol shared by the PvP server and its scripted clients. */

import type { GameState } from '@iron-parley/engine'

export type Side = 'p1' | 'p2'

export interface DraftEntry {
  defId: string
  col: number
}

export interface ClockState {
  p1: number
  p2: number
}

export interface ReplayEvent {
  turn: number
  actor: Side
  type: 'start' | 'draft' | 'strike' | 'parley' | 'concede' | 'timeout' | 'rematch'
  text: string
}

export type ClientMessage =
  | {
      type: 'hello'
      name?: string
      playerKey: string
      botDifficulty?: 'levy' | 'sworn' | 'calamity'
      /** Account access token, used for online presence and friend lists. */
      token?: string
      /** Resume the same waiting room/seat after the app was backgrounded. */
      resume?: { code: string; token: string }
    }
  | { type: 'create-room'; arena?: string }
  | { type: 'join-room'; code: string }
  | { type: 'queue'; ranked?: boolean; arena?: string }
  | { type: 'leave' }
  | { type: 'draft'; champions: DraftEntry[]; unlocked?: string[]; token?: string }
  | { type: 'parley'; choice: 'swap' | 'guarded'; colA?: number; colB?: number; col?: number }
  | { type: 'strike'; attackerCol: number; targetCol: number }
  | { type: 'emote'; emote: EmoteId }
  | { type: 'concede' }
  | { type: 'rematch' }
  | { type: 'ping' }

export type EmoteId = 'bow' | 'taunt' | 'well-fought' | 'guard'

export interface RatingDelta {
  rating: number
  delta: number
  tier: string
  tierName: string
  floor: number
}

export type ServerMessage =
  | { type: 'welcome'; playerKey: string; name: string }
  | {
      type: 'room'
      code: string
      status: 'waiting' | 'drafting' | 'battle' | 'ended'
      ranked: boolean
      arena?: string
      players: Array<{ name: string; side: Side | null; connected: boolean; drafted: boolean }>
      /** This seat's side and private resume token (sent only to that seat). */
      you?: Side
      reconnectToken?: string
      /** How long a disconnected waiting seat is kept, in ms. */
      graceMs?: number
    }
  | { type: 'draft-start' }
  | { type: 'draft-state'; submitted: string[] }
  | {
      type: 'match-start'
      state: GameState
      you: Side
      clock: ClockState
      opponent: string
      opponentKey: string
      ranked: boolean
      arena?: string
      mutator?: { id: string; name: string; text: string } | null
      cosmetics?: { you: Record<string, string>; opponent: Record<string, string> }
      rematch?: boolean
    }
  | { type: 'state'; state: GameState; clock: ClockState; event?: ReplayEvent }
  | { type: 'clock'; clock: ClockState }
  | { type: 'reject'; reason: string }
  | { type: 'match-end'; winner: Side | null; reason: 'concede' | 'timeout' | 'defeat' }
  | { type: 'opponent-left'; graceMs: number }
  | { type: 'opponent-back' }
  | { type: 'rematch-state'; ready: Side[] }
  | { type: 'history'; events: ReplayEvent[] }
  | { type: 'queue-status'; waiting: boolean; botInMs?: number }
  | { type: 'emote'; from: Side; emote: EmoteId; name: string }
  | { type: 'rating-update'; you: RatingDelta; opponent: RatingDelta }
  | { type: 'error'; message: string }
