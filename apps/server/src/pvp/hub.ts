/**
 * PvP hub: rooms by code, casual queue, clearly-labelled bots when the queue is
 * empty, draft hand-off, authoritative strikes, chess clocks, reconnect grace
 * and rematches.
 */

import type { WebSocket } from 'ws'
import { randomUUID } from 'node:crypto'
import { chooseAIMove, type AIDifficulty, type Champion } from '@iron-parley/engine'
import { enemyWarband } from '@iron-parley/content'
import { validateDraft, validateUnlocks } from './draft'
import { PvpMatch } from './match'
import { isBlocked, recordRankedResult, saveMatchSummary } from './ranked'
import { verifyAccessToken } from '../auth/tokens'
import { heartbeat, markOffline, markOnline } from '../presence'
import { normalizeProfile } from '../profile'
import { LEDGER_XP_PER_MATCH, mutatorFor } from '../liveops/content'
import { addLedgerXp, applyMutator, equippedCosmetics, progressContract } from '../liveops/service'
import type { Queryable } from '../db'
import type {
  ClientMessage,
  DraftEntry,
  EmoteId,
  RatingDelta,
  ReplayEvent,
  ServerMessage,
  Side,
} from '@iron-parley/protocol/pvp'

const BOT_WAIT_MS = 6000
/** Grace for a disconnected battle seat before it concedes. */
const RECONNECT_GRACE_MS = 60000
/**
 * Grace for a waiting/drafting seat. The host leaves the app to send the room
 * code; the room, code and seat must survive at least five minutes.
 */
export const WAITING_GRACE_MS = 5 * 60 * 1000

interface Seat {
  key: string
  name: string
  side: Side
  socket?: WebSocket
  isBot: boolean
  team?: Champion[]
  lastEmoteAt?: number
  emoteCount?: number
  cosmetics?: Record<string, string>
  /** Private token that lets this seat resume the same room after a drop. */
  reconnectToken: string
  reconnectTimer?: NodeJS.Timeout
  disconnectedAt?: number
}

interface Room {
  code: string
  status: 'waiting' | 'drafting' | 'battle' | 'ended'
  ranked: boolean
  /** Aesthetic battlefield chosen by the host (or the first queued player). */
  arena?: string
  botDifficulty?: AIDifficulty
  seats: Seat[]
  drafts: Map<string, DraftEntry[]>
  match?: PvpMatch
  rematch: Set<string>
  history: ReplayEvent[]
  clockTimer?: NodeJS.Timeout
  botTimer?: NodeJS.Timeout
}

interface Client {
  key: string
  name: string
  room?: Room
  seat?: Seat
  botTimer?: NodeJS.Timeout
  botDifficulty?: AIDifficulty
  recent?: number[]
  /** Resolved from the access token for presence. */
  accountId?: string
}

const cleanName = (name?: string, fallback = 'Wanderer'): string =>
  (name ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) || fallback

/** Arena ids are aesthetic only; accept a simple slug and let the client fall back. */
const cleanArena = (arena?: string): string | undefined =>
  typeof arena === 'string' && /^[a-z0-9-]{3,32}$/.test(arena) ? arena : undefined

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const makeCode = (): string =>
  Array.from({ length: 5 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('')

export class PvpHub {
  private clients = new Map<WebSocket, Client>()
  private rooms = new Map<string, Room>()
  private queue: Array<{ socket: WebSocket; key: string; name: string; ranked: boolean; arena?: string }> = []

  constructor(private db?: Queryable) {}

  connect(socket: WebSocket): void {
    this.clients.set(socket, { key: '', name: 'Wanderer' })
    socket.on('message', (raw: Buffer | string) => this.onMessage(socket, raw))
    socket.on('close', () => this.onClose(socket))
    socket.on('error', () => this.onClose(socket))
  }

  stats(): { rooms: number; queued: number; clients: number } {
    return { rooms: this.rooms.size, queued: this.queue.length, clients: this.clients.size }
  }

  /* ------------------------------------------------------------------ */
  /* plumbing                                                            */
  /* ------------------------------------------------------------------ */

  private send(socket: WebSocket | undefined, message: ServerMessage): void {
    if (!socket || socket.readyState !== 1) return
    socket.send(JSON.stringify(message))
  }

  private sendSeat(seat: Seat, message: ServerMessage): void {
    this.send(seat.socket, message)
  }

  private broadcast(room: Room, message: ServerMessage): void {
    room.seats.forEach((seat) => this.sendSeat(seat, message))
  }

  private opponentOf(room: Room, seat: Seat): Seat | undefined {
    return room.seats.find((s) => s.side !== seat.side)
  }

  private roomBySeatKey(key: string): { room: Room; seat: Seat } | null {
    for (const room of this.rooms.values()) {
      const seat = room.seats.find((s) => s.key === key && !s.isBot)
      if (seat) return { room, seat }
    }
    return null
  }

  private broadcastRoom(room: Room): void {
    const players = room.seats.map((seat) => ({
      name: seat.name,
      side: seat.side,
      connected: seat.isBot || Boolean(seat.socket),
      drafted: room.drafts.has(seat.key),
    }))
    // Sent per seat so each player gets their own private resume token.
    for (const seat of room.seats) {
      this.sendSeat(seat, {
        type: 'room',
        code: room.code,
        status: room.status,
        ranked: room.ranked,
        arena: room.arena,
        players,
        you: seat.side,
        reconnectToken: seat.isBot ? undefined : seat.reconnectToken,
        graceMs: room.status === 'waiting' || room.status === 'drafting' ? WAITING_GRACE_MS : undefined,
      })
    }
  }

  private broadcastState(room: Room, event?: ReplayEvent): void {
    if (!room.match) return
    this.broadcast(room, {
      type: 'state',
      state: room.match.state,
      clock: room.match.clock,
      event,
    })
  }

  /* ------------------------------------------------------------------ */
  /* messages                                                            */
  /* ------------------------------------------------------------------ */

  private onMessage(socket: WebSocket, raw: Buffer | string): void {
    let message: ClientMessage
    try {
      message = JSON.parse(raw.toString()) as ClientMessage
    } catch {
      this.send(socket, { type: 'error', message: 'Malformed message' })
      return
    }
    if (!message || typeof message.type !== 'string') return
    const client = this.clients.get(socket)
    if (!client) return

    // Cheap abuse guard: no client may flood the socket.
    const now = Date.now()
    client.recent = (client.recent ?? []).filter((t) => now - t < 5000)
    client.recent.push(now)
    if (client.recent.length > 40) {
      socket.close(1008, 'Message rate exceeded')
      return
    }

    if (message.type === 'hello') {
      void this.hello(
        socket,
        client,
        message.playerKey,
        message.name,
        message.botDifficulty,
        message.token,
        message.resume,
      )
      return
    }
    if (client.accountId) heartbeat(client.accountId)
    if (!client.key) {
      this.send(socket, { type: 'error', message: 'Send hello first' })
      return
    }

    switch (message.type) {
      case 'ping':
        return
      case 'create-room':
        this.createRoom(socket, client, false, message.arena)
        return
      case 'join-room':
        void this.joinRoom(socket, client, message.code)
        return
      case 'queue':
        void this.enqueue(socket, client, message.ranked === true, message.arena)
        return
      case 'leave':
        this.leave(client)
        return
      case 'draft':
        void this.submitDraft(client, message.champions, message.unlocked, message.token)
        return
      case 'parley':
        this.parley(client, message)
        return
      case 'strike':
        this.strike(client, message.attackerCol, message.targetCol)
        return
      case 'emote':
        this.emote(client, message.emote)
        return
      case 'concede':
        this.concede(client)
        return
      case 'rematch':
        this.rematch(client)
        return
      default:
        this.send(socket, { type: 'error', message: 'Unknown message' })
    }
  }

  private roomByResume(code: string, token: string): { room: Room; seat: Seat } | null {
    const room = this.rooms.get((code ?? '').trim().toUpperCase())
    if (!room) return null
    const seat = room.seats.find((s) => !s.isBot && s.reconnectToken === token)
    return seat ? { room, seat } : null
  }

  private async hello(
    socket: WebSocket,
    client: Client,
    playerKey: string,
    name?: string,
    botDifficulty?: AIDifficulty,
    token?: string,
    resume?: { code: string; token: string },
  ): Promise<void> {
    if (!playerKey || typeof playerKey !== 'string' || playerKey.length > 80) {
      this.send(socket, { type: 'error', message: 'A player key is required' })
      return
    }
    client.key = playerKey
    client.name = cleanName(name)
    client.botDifficulty = botDifficulty ?? 'sworn'

    if (token) {
      try {
        const claims = await verifyAccessToken(token)
        client.accountId = claims.sub
        markOnline(claims.sub)
      } catch {
        // An expired token only means no presence; duelling still works.
      }
    }

    this.send(socket, { type: 'welcome', playerKey, name: client.name })

    // A private resume token beats the per-install key: the same room, code,
    // seat and draft are restored even if the app generated a new key.
    const existing =
      (resume ? this.roomByResume(resume.code, resume.token) : null) ??
      this.roomBySeatKey(playerKey)
    if (!existing) return
    const { room, seat } = existing
    if (seat.reconnectTimer) {
      clearTimeout(seat.reconnectTimer)
      seat.reconnectTimer = undefined
    }
    seat.disconnectedAt = undefined
    seat.socket = socket
    client.room = room
    client.seat = seat
    const opponent = this.opponentOf(room, seat)
    if (opponent) this.sendSeat(opponent, { type: 'opponent-back' })
    this.broadcastRoom(room)
    if (room.match) {
      this.send(socket, {
        type: 'match-start',
        state: room.match.state,
        you: seat.side,
        clock: room.match.clock,
        opponent: opponent?.name ?? 'Opponent',
        opponentKey: opponent?.key ?? '',
        ranked: room.ranked,
        arena: room.arena,
        cosmetics: {
          you: seat.cosmetics ?? {},
          opponent: opponent?.cosmetics ?? {},
        },
        rematch: room.status === 'battle' && room.rematch.size > 0,
      })
    } else if (room.status === 'drafting') {
      this.send(socket, { type: 'draft-start' })
    }
  }

  /* ------------------------------------------------------------------ */
  /* rooms                                                               */
  /* ------------------------------------------------------------------ */

  private createRoom(socket: WebSocket, client: Client, ranked = false, arena?: string): Room {
    let code = makeCode()
    while (this.rooms.has(code)) code = makeCode()
    const room: Room = {
      code,
      status: 'waiting',
      ranked,
      arena: cleanArena(arena),
      seats: [],
      drafts: new Map(),
      rematch: new Set(),
      history: [],
    }
    this.rooms.set(code, room)
    const seat = this.seat(room, socket, client, 'p1', false)
    client.room = room
    client.seat = seat
    this.broadcastRoom(room)
    return room
  }

  private seat(
    room: Room,
    socket: WebSocket | undefined,
    client: { key: string; name: string },
    side: Side,
    isBot: boolean,
  ): Seat {
    const seat: Seat = {
      key: client.key,
      name: client.name,
      side,
      socket,
      isBot,
      reconnectToken: isBot ? '' : randomUUID(),
    }
    room.seats.push(seat)
    return seat
  }

  private async joinRoom(socket: WebSocket, client: Client, code: string): Promise<void> {
    if (client.room) {
      this.send(socket, { type: 'reject', reason: 'Leave your current room first' })
      return
    }
    const room = this.rooms.get((code ?? '').trim().toUpperCase())
    if (!room) {
      this.send(socket, { type: 'reject', reason: 'No room with that code' })
      return
    }
    if (room.status !== 'waiting' || room.seats.length >= 2) {
      this.send(socket, { type: 'reject', reason: 'That room is already engaged' })
      return
    }
    const host = room.seats[0]
    if (this.db && host && (await isBlocked(this.db, host.key, client.key))) {
      this.send(socket, { type: 'reject', reason: 'Cannot join that room' })
      return
    }
    const seat = this.seat(room, socket, client, 'p2', false)
    client.room = room
    client.seat = seat
    this.broadcastRoom(room)
    this.startDraft(room)
  }

  private async enqueue(socket: WebSocket, client: Client, ranked = false, arena?: string): Promise<void> {
    if (client.room) {
      this.send(socket, { type: 'reject', reason: 'Already in a room' })
      return
    }
    if (this.queue.some((q) => q.key === client.key)) return

    let opponentIndex = -1
    for (let i = 0; i < this.queue.length; i += 1) {
      const candidate = this.queue[i]
      if (candidate.ranked !== ranked) continue
      if (this.db && (await isBlocked(this.db, candidate.key, client.key))) continue
      opponentIndex = i
      break
    }

    const opponent = opponentIndex >= 0 ? this.queue.splice(opponentIndex, 1)[0] : undefined
    if (opponent) {
      const otherClient = this.clients.get(opponent.socket)
      if (otherClient?.botTimer) {
        clearTimeout(otherClient.botTimer)
        otherClient.botTimer = undefined
      }
      // The player who was waiting first sets the field for both.
      const room = this.createRoom(socket, client, ranked, opponent.arena ?? arena)
      const otherSeat = this.seat(
        room,
        opponent.socket,
        { key: opponent.key, name: opponent.name },
        'p2',
        false,
      )
      if (otherClient) {
        otherClient.room = room
        otherClient.seat = otherSeat
      }
      this.broadcastRoom(room)
      this.startDraft(room)
      return
    }

    this.queue.push({ socket, key: client.key, name: client.name, ranked, arena })
    this.send(socket, { type: 'queue-status', waiting: true, botInMs: BOT_WAIT_MS })
    client.botTimer = setTimeout(() => {
      const idx = this.queue.findIndex((q) => q.key === client.key)
      if (idx < 0) return
      this.queue.splice(idx, 1)
      // Bot engagements are always unranked and clearly labeled.
      const tier =
        client.botDifficulty === 'levy'
          ? 'Levy'
          : client.botDifficulty === 'calamity'
            ? 'Calamity'
            : 'Sworn'
      const room = this.createRoom(socket, client, false, arena)
      room.botDifficulty = client.botDifficulty ?? 'sworn'
      this.seat(room, undefined, { key: `bot-${room.code}`, name: `Gilded Bot · ${tier} AI` }, 'p2', true)
      this.broadcastRoom(room)
      this.startDraft(room)
    }, BOT_WAIT_MS)
  }

  private leave(client: Client): void {
    const idx = this.queue.findIndex((q) => q.key === client.key)
    if (idx >= 0) this.queue.splice(idx, 1)
    if (client.botTimer) clearTimeout(client.botTimer)
    const room = client.room
    const seat = client.seat
    if (!room || !seat) return
    if (room.status === 'battle') {
      this.concede(client)
      return
    }
    if (seat.reconnectTimer) clearTimeout(seat.reconnectTimer)
    room.seats = room.seats.filter((s) => s.key !== seat.key)
    client.room = undefined
    client.seat = undefined
    if (room.seats.length === 0) this.rooms.delete(room.code)
    else this.broadcastRoom(room)
  }

  private startDraft(room: Room): void {
    room.status = 'drafting'
    room.drafts.clear()
    room.match = undefined
    this.broadcastRoom(room)
    this.broadcast(room, { type: 'draft-start' })
    for (const seat of room.seats) {
      if (seat.isBot) {
        setTimeout(() => this.botDraft(room, seat), 900)
      }
    }
  }

  private botDraft(room: Room, seat: Seat): void {
    if (room.status !== 'drafting' || room.drafts.has(seat.key)) return
    const team = enemyWarband()
    const entries = team.map((c) => ({ defId: c.id, col: c.col }))
    const validated = validateDraft(entries)
    if (!validated.ok) return
    seat.team = validated.champions
    room.drafts.set(seat.key, entries)
    this.broadcast(room, {
      type: 'draft-state',
      submitted: [...room.drafts.keys()],
    })
    void this.maybeStartMatch(room)
  }

  private async submitDraft(
    client: Client,
    entries: DraftEntry[],
    unlocked?: string[],
    token?: string,
  ): Promise<void> {
    const room = client.room
    const seat = client.seat
    if (!room || !seat) return
    if (room.status !== 'drafting') {
      this.send(seat.socket, { type: 'reject', reason: 'Draft is not open' })
      return
    }
    if (room.drafts.has(seat.key)) {
      this.send(seat.socket, { type: 'reject', reason: 'Draft already submitted' })
      return
    }
    const validated = validateDraft(entries)
    if (!validated.ok) {
      this.send(seat.socket, { type: 'reject', reason: validated.reason })
      return
    }

    // Signed-in players are checked against their cloud save, which the
    // server owns. Guests fall back to the list their client sent.
    let authoritative: string[] | null = null
    if (token && this.db) {
      try {
        const claims = await verifyAccessToken(token)
        const { rows } = await this.db.query<{ data: unknown }>(
          'SELECT data FROM player_profiles WHERE account_id = $1',
          [claims.sub],
        )
        if (rows[0]) authoritative = normalizeProfile(rows[0].data).unlockedChampions
      } catch {
        this.send(seat.socket, { type: 'reject', reason: 'Sign-in expired · draft again' })
        return
      }
    }
    const unlockError = authoritative
      ? entries.find((entry) => !authoritative!.includes(entry.defId))
        ? `Champion not unlocked: ${entries.find((entry) => !authoritative!.includes(entry.defId))!.defId}`
        : null
      : validateUnlocks(entries, unlocked)
    if (unlockError) {
      this.send(seat.socket, { type: 'reject', reason: unlockError })
      return
    }
    seat.team = validated.champions
    room.drafts.set(seat.key, entries)
    this.broadcast(room, { type: 'draft-state', submitted: [...room.drafts.keys()] })
    void this.maybeStartMatch(room)
  }

  private async maybeStartMatch(room: Room): Promise<void> {
    if (room.status !== 'drafting') return
    if (!room.seats.every((seat) => room.drafts.has(seat.key))) return
    if (!room.seats.every((seat) => seat.team)) return

    const seat1 = room.seats.find((s) => s.side === 'p1')!
    const seat2 = room.seats.find((s) => s.side === 'p2')!
    const p1 = seat1.team!
    const p2 = seat2.team!

    const loadCosmetics = async (key: string): Promise<Record<string, string>> => {
      if (!this.db) return {}
      try {
        return await equippedCosmetics(this.db, key)
      } catch {
        return {}
      }
    }
    const c1 = await loadCosmetics(seat1.key)
    const c2 = await loadCosmetics(seat2.key)
    seat1.cosmetics = c1
    seat2.cosmetics = c2

    room.status = 'battle'
    room.rematch.clear()
    room.match = new PvpMatch(p1, p2)
    room.history = [...room.match.history]

    // Casual rooms carry the weekly mutator; ranked stays standard rules.
    const mutator = room.ranked ? null : mutatorFor()
    if (mutator) {
      room.match.state.p1 = applyMutator(room.match.state.p1, mutator)
      room.match.state.p2 = applyMutator(room.match.state.p2, mutator)
      if (mutator.noParley) {
        room.match.state.parleyUsed = true
        room.match.state.parleyAvailable = false
      }
    }

    for (const seat of room.seats) {
      seat.emoteCount = 0
      seat.lastEmoteAt = undefined
      const opponent = this.opponentOf(room, seat)
      this.sendSeat(seat, {
        type: 'match-start',
        state: room.match.state,
        you: seat.side,
        clock: room.match.clock,
        opponent: opponent?.name ?? 'Opponent',
        opponentKey: opponent?.key ?? '',
        ranked: room.ranked,
        arena: room.arena,
        mutator: mutator ? { id: mutator.id, name: mutator.name, text: mutator.text } : null,
        cosmetics: {
          you: seat.side === 'p1' ? c1 : c2,
          opponent: seat.side === 'p1' ? c2 : c1,
        },
      })
    }
    this.startClock(room)
    this.scheduleBot(room)
  }

  private startClock(room: Room): void {
    if (room.clockTimer) clearInterval(room.clockTimer)
    room.clockTimer = setInterval(() => {
      if (!room.match || room.match.ended) return
      const check = room.match.checkClock()
      if (check.timedOut) {
        this.endMatch(room, 'timeout', room.match.winner)
      } else {
        this.broadcast(room, { type: 'clock', clock: room.match.clock })
      }
    }, 1000)
  }

  /* ------------------------------------------------------------------ */
  /* battle actions                                                      */
  /* ------------------------------------------------------------------ */

  private strike(client: Client, attackerCol: number, targetCol: number): void {
    const room = client.room
    const seat = client.seat
    if (!room?.match || !seat) return
    const result = room.match.strike(seat.side, attackerCol, targetCol)
    if (!result.ok) {
      this.send(seat.socket, { type: 'reject', reason: result.reason })
      return
    }
    this.broadcastState(room, result.event)
    if (room.match.ended) {
      this.endMatch(room, room.match.endReason ?? 'defeat', room.match.winner)
      return
    }
    this.scheduleBot(room)
  }

  private parley(
    client: Client,
    message: { choice: 'swap' | 'guarded'; colA?: number; colB?: number; col?: number },
  ): void {
    const room = client.room
    const seat = client.seat
    if (!room?.match || !seat) return
    const result = room.match.parley(seat.side, message.choice, message)
    if (!result.ok) {
      this.send(seat.socket, { type: 'reject', reason: result.reason })
      return
    }
    this.broadcastState(room, result.event)
    this.scheduleBot(room)
  }

  private concede(client: Client): void {
    const room = client.room
    const seat = client.seat
    if (!room?.match || !seat) return
    const result = room.match.concede(seat.side)
    if (result.ok) this.endMatch(room, 'concede', room.match.winner)
  }

  /** Fixed emotes only: no free text, cooldown and a per-match cap. */
  private emote(client: Client, emote: EmoteId): void {
    const room = client.room
    const seat = client.seat
    if (!room || !seat || room.status !== 'battle') return
    if (!['bow', 'taunt', 'well-fought', 'guard'].includes(emote)) return
    const now = Date.now()
    if (seat.lastEmoteAt && now - seat.lastEmoteAt < 3000) {
      this.send(seat.socket, { type: 'reject', reason: 'Emote cooldown' })
      return
    }
    if ((seat.emoteCount ?? 0) >= 8) {
      this.send(seat.socket, { type: 'reject', reason: 'Emote limit reached' })
      return
    }
    seat.lastEmoteAt = now
    seat.emoteCount = (seat.emoteCount ?? 0) + 1
    this.broadcast(room, { type: 'emote', from: seat.side, emote, name: seat.name })
    if (this.db) void progressContract(this.db, seat.key, 'emote')
  }

  private rematch(client: Client): void {
    const room = client.room
    const seat = client.seat
    if (!room || !seat) return
    this.handleRematch(room, seat)
  }

  private handleRematch(room: Room, seat: Seat): void {
    if (room.status !== 'ended') {
      this.send(seat.socket, { type: 'reject', reason: 'The match is still running' })
      return
    }
    room.rematch.add(seat.key)
    this.broadcast(room, {
      type: 'rematch-state',
      ready: room.seats.filter((s) => room.rematch.has(s.key)).map((s) => s.side),
    })
    if (room.seats.every((s) => room.rematch.has(s.key))) {
      this.startDraft(room)
      return
    }
    // A bot always accepts the rematch.
    const bot = room.seats.find((s) => s.isBot)
    if (bot && !room.rematch.has(bot.key)) {
      setTimeout(() => {
        if (room.status === 'ended') this.handleRematch(room, bot)
      }, 900)
    }
  }

  private endMatch(room: Room, reason: 'concede' | 'timeout' | 'defeat', winner: Side | null): void {
    if (room.status === 'ended') return
    room.status = 'ended'
    if (room.clockTimer) clearInterval(room.clockTimer)
    if (room.botTimer) clearTimeout(room.botTimer)
    room.history = room.match?.history ?? room.history
    this.broadcast(room, { type: 'match-end', winner, reason })
    this.broadcast(room, { type: 'history', events: room.history })
    this.broadcastRoom(room)
    void this.settleRanked(room, winner)
    void this.awardLiveOps(room, winner)
    void this.saveMatch(room, winner)
  }

  /** Persist the War Dispatch log for the replay viewer. */
  private async saveMatch(room: Room, winner: Side | null): Promise<void> {
    if (!this.db) return
    const p1 = room.seats.find((s) => s.side === 'p1')
    const p2 = room.seats.find((s) => s.side === 'p2')
    if (!p1 || !p2) return
    try {
      await saveMatchSummary(this.db, {
        id: randomUUID(),
        roomCode: room.code,
        p1: { key: p1.key, name: p1.name },
        p2: { key: p2.key, name: p2.name },
        winner,
        reason: room.match?.endReason ?? null,
        ranked: room.ranked,
        events: room.history,
      })
    } catch {
      // History is best-effort; never break the match.
    }
  }

  /** Contracts and War Ledger XP; failures never break the match. */
  private async awardLiveOps(room: Room, winner: Side | null): Promise<void> {
    if (!this.db) return
    for (const seat of room.seats) {
      if (seat.isBot) continue
      try {
        await progressContract(this.db, seat.key, 'played')
        if (winner === seat.side) await progressContract(this.db, seat.key, 'won')
        await addLedgerXp(this.db, seat.key, LEDGER_XP_PER_MATCH)
      } catch {
        // Live ops are best-effort.
      }
    }
  }

  /** Persist ranked changes and tell each seat their own delta. */
  private async settleRanked(room: Room, winner: Side | null): Promise<void> {
    if (!room.ranked || !this.db) return
    const p1 = room.seats.find((s) => s.side === 'p1')
    const p2 = room.seats.find((s) => s.side === 'p2')
    if (!p1 || !p2) return
    try {
      const updates = await recordRankedResult(
        this.db,
        { key: p1.key, name: p1.name },
        { key: p2.key, name: p2.name },
        winner,
      )
      const delta = (u: typeof updates.p1): RatingDelta => ({
        rating: u.rating,
        delta: u.delta,
        tier: u.tier,
        tierName: u.tierName,
        floor: u.floor,
      })
      this.sendSeat(p1, {
        type: 'rating-update',
        you: delta(updates.p1),
        opponent: delta(updates.p2),
      })
      this.sendSeat(p2, {
        type: 'rating-update',
        you: delta(updates.p2),
        opponent: delta(updates.p1),
      })
    } catch {
      // Ranking must never break the match itself.
    }
  }

  /* ------------------------------------------------------------------ */
  /* bots                                                                */
  /* ------------------------------------------------------------------ */

  private scheduleBot(room: Room): void {
    if (!room.match || room.match.ended) return
    const active = room.match.state.activePlayer
    const seat = room.seats.find((s) => s.side === active)
    if (!seat?.isBot) return
    if (room.botTimer) clearTimeout(room.botTimer)
    room.botTimer = setTimeout(() => this.botMove(room, seat), 850)
  }

  private botMove(room: Room, seat: Seat): void {
    const match = room.match
    if (!match || match.ended || match.state.activePlayer !== seat.side) return

    const move = chooseAIMove(match.state, room.botDifficulty ?? 'sworn')
    if (move.kind === 'parleyGuarded' && move.col !== undefined) {
      const result = match.parley(seat.side, 'guarded', { col: move.col })
      if (result.ok) this.broadcastState(room, result.event)
      this.scheduleBot(room)
      return
    }
    if (move.kind === 'parleySwap' && move.colA !== undefined && move.colB !== undefined) {
      const result = match.parley(seat.side, 'swap', { colA: move.colA, colB: move.colB })
      if (result.ok) this.broadcastState(room, result.event)
      this.scheduleBot(room)
      return
    }
    if (move.kind === 'attack' && move.attackerCol !== undefined && move.targetCol !== undefined) {
      const result = match.strike(seat.side, move.attackerCol, move.targetCol)
      if (result.ok) {
        this.broadcastState(room, result.event)
        if (match.ended) {
          this.endMatch(room, match.endReason ?? 'defeat', match.winner)
          return
        }
      }
    }
    this.scheduleBot(room)
  }

  /* ------------------------------------------------------------------ */
  /* disconnects                                                         */
  /* ------------------------------------------------------------------ */

  private onClose(socket: WebSocket): void {
    const client = this.clients.get(socket)
    this.clients.delete(socket)
    if (!client) return
    if (client.accountId) markOffline(client.accountId)

    const queueIdx = this.queue.findIndex((q) => q.key === client.key)
    if (queueIdx >= 0) this.queue.splice(queueIdx, 1)
    if (client.botTimer) clearTimeout(client.botTimer)

    const room = client.room
    const seat = client.seat
    if (!room || !seat) return
    // The seat may already have been resumed by a newer socket; the old
    // socket's close must not tear that fresh connection down.
    if (seat.socket && seat.socket !== socket) return
    seat.socket = undefined
    seat.disconnectedAt = Date.now()

    if (room.status === 'battle' && room.match && !room.match.ended) {
      const opponent = this.opponentOf(room, seat)
      if (opponent) this.sendSeat(opponent, { type: 'opponent-left', graceMs: RECONNECT_GRACE_MS })
      if (seat.reconnectTimer) clearTimeout(seat.reconnectTimer)
      seat.reconnectTimer = setTimeout(() => {
        if (room.match && !room.match.ended) {
          room.match.concede(seat.side)
          this.endMatch(room, 'concede', room.match.winner)
        }
      }, RECONNECT_GRACE_MS)
      return
    }

    if (room.status === 'waiting' || room.status === 'drafting') {
      // Keep the room, code and seat: the host may be backgrounding the app to
      // send the code. Only the grace timer (five minutes) may remove them.
      if (seat.reconnectTimer) clearTimeout(seat.reconnectTimer)
      seat.reconnectTimer = setTimeout(() => {
        seat.reconnectTimer = undefined
        if (seat.socket) return
        room.seats = room.seats.filter((s) => s.key !== seat.key)
        if (room.seats.every((s) => s.isBot)) this.rooms.delete(room.code)
        else this.broadcastRoom(room)
      }, WAITING_GRACE_MS)
      this.broadcastRoom(room)
    }
  }
}
