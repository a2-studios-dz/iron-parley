/**
 * Offline gem economy reconciliation.
 *
 * Every local earn/spend (and champion unlock) is recorded as an intent with a
 * stable id. When a cloud session exists the queue is replayed in order against
 * POST /economy/intent, which applies each id at most once. Refused intents are
 * dropped and the server balance is adopted; network failures keep the rest of
 * the queue for the next reconnect. The game stays fully playable offline.
 */

import {
  fetchEconomyProfile,
  loadSession,
  postEconomyIntent,
  type EconomyIntentResult,
  type EconomySnapshot,
} from '../api/cloud'

export const GEM_INTENTS_KEY = 'iron-parley-gem-intents-v1'

export interface GemIntent {
  /** Stable across retries; also the server-side idempotency key. */
  id: string
  delta: number
  reason?: string
  championId?: string
  createdAt: number
}

export type NewGemIntent = Omit<GemIntent, 'id' | 'createdAt'> & {
  id?: string
  createdAt?: number
}

export interface IntentRefusal {
  intent: GemIntent
  status: number
  error: string
  serverGems?: number
}

export interface ReplayOutcome {
  /** Intent ids that were applied (or already resolved) and can be removed. */
  applied: string[]
  refused: IntentRefusal[]
  /** Intents kept for a later retry (network/auth failure). */
  remaining: GemIntent[]
  last: EconomyIntentResult | null
}

export type IntentPoster = (intent: GemIntent) => Promise<EconomyIntentResult>

/* ------------------------------------------------------------------ */
/* Persisted queue                                                     */
/* ------------------------------------------------------------------ */

function isIntent(value: unknown): value is GemIntent {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.delta === 'number' &&
    Number.isFinite(v.delta) &&
    (v.reason === undefined || typeof v.reason === 'string') &&
    (v.championId === undefined || typeof v.championId === 'string') &&
    typeof v.createdAt === 'number'
  )
}

function readIntents(): GemIntent[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(GEM_INTENTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter(isIntent) : []
  } catch {
    return []
  }
}

function writeIntents(intents: GemIntent[]): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(GEM_INTENTS_KEY, JSON.stringify(intents))
  } catch {
    // storage unavailable: the game keeps its in-memory profile
  }
}

/** Stable, collision-resistant id with a fallback for old webviews. */
export function newIntentId(): string {
  try {
    const c = globalThis.crypto
    if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  } catch {
    // fall through
  }
  return `gem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Append an intent, keeping insertion order. Re-enqueuing an id is a no-op. */
export function enqueueIntent(input: NewGemIntent): GemIntent {
  const intent: GemIntent = {
    ...input,
    id: input.id ?? newIntentId(),
    createdAt: input.createdAt ?? Date.now(),
  }
  const intents = readIntents()
  const existing = intents.find((i) => i.id === intent.id)
  if (existing) return existing
  intents.push(intent)
  writeIntents(intents)
  return intent
}

/** Alias matching the public helper name. */
export const enqueue = enqueueIntent

export function list(): GemIntent[] {
  return readIntents()
}

export function remove(ids: string[]): GemIntent[] {
  const drop = new Set(ids)
  const next = readIntents().filter((i) => !drop.has(i.id))
  writeIntents(next)
  return next
}

export function clearIntents(): void {
  writeIntents([])
}

/* ------------------------------------------------------------------ */
/* Reconciliation                                                      */
/* ------------------------------------------------------------------ */

/**
 * Recover the server-side baseline from an optimistic local save: undo every
 * pending intent (gems and champion unlocks) before migrating. The intents are
 * then replayed, so an offline change is never counted twice.
 */
export function baselineEconomy(
  gems: number,
  unlockedChampions: string[],
  pending: GemIntent[] = list(),
): EconomySnapshot {
  const delta = pending.reduce((sum, i) => sum + i.delta, 0)
  const pendingUnlocks = new Set(
    pending.filter((i) => i.championId && i.delta < 0).map((i) => i.championId as string),
  )
  return {
    gems: Math.max(0, Math.floor(gems) - delta),
    unlockedChampions: unlockedChampions.filter((id) => !pendingUnlocks.has(id)),
  }
}

function classifyFailure(err: unknown): { status: number; error: string; serverGems?: number } {
  const e = (err && typeof err === 'object' ? err : {}) as {
    status?: unknown
    body?: unknown
  }
  const status = typeof e.status === 'number' ? e.status : 0
  const body = (e.body && typeof e.body === 'object' ? e.body : {}) as {
    error?: unknown
    gems?: unknown
  }
  return {
    status,
    error: typeof body.error === 'string' ? body.error : status ? `http-${status}` : 'offline',
    serverGems: typeof body.gems === 'number' ? body.gems : undefined,
  }
}

/**
 * Pure replay loop. Refusals (400/404/409) are recorded and dropped; the first
 * transport/auth/server failure stops the run and keeps the rest in order.
 */
export async function replayQueue(
  pending: GemIntent[],
  post: IntentPoster,
): Promise<ReplayOutcome> {
  const applied: string[] = []
  const refused: IntentRefusal[] = []
  const remaining: GemIntent[] = []
  let last: EconomyIntentResult | null = null
  let stopped = false

  for (const intent of pending) {
    if (stopped) {
      remaining.push(intent)
      continue
    }
    try {
      const result = await post(intent)
      applied.push(intent.id)
      last = result
    } catch (err) {
      const failure = classifyFailure(err)
      if (failure.status === 400 || failure.status === 404 || failure.status === 409) {
        refused.push({ intent, ...failure })
      } else {
        stopped = true
        remaining.push(intent)
      }
    }
  }

  return { applied, refused, remaining, last }
}

export interface ReplayOptions {
  post?: IntentPoster
  fetchProfile?: () => Promise<EconomySnapshot | null>
  onRefused?: (refusal: IntentRefusal) => void
}

/**
 * Replay the persisted queue for the current session and adopt the server's
 * authoritative balance/unlocks. Returns null when there is nothing to do
 * (no session or empty queue), so PvE offline never touches the network.
 */
export async function replayPendingIntents(
  opts: ReplayOptions = {},
): Promise<ReplayOutcome | null> {
  const session = loadSession()
  if (!session) return null
  const pending = list()
  if (pending.length === 0) return null

  const post =
    opts.post ??
    ((intent: GemIntent) =>
      postEconomyIntent(session, {
        intentId: intent.id,
        delta: intent.delta,
        reason: intent.reason,
        championId: intent.championId,
      }))

  const outcome = await replayQueue(pending, post)
  remove([...outcome.applied, ...outcome.refused.map((r) => r.intent.id)])

  // Loaded lazily: profileStore imports this module for enqueue/baseline.
  const { useProfileStore } = await import('../store/profileStore')
  const store = useProfileStore.getState()

  for (const refusal of outcome.refused) {
    opts.onRefused?.(refusal)
    // A refused spend must not leave the champion locally unlocked.
    if (refusal.intent.championId) store.revertChampionUnlock(refusal.intent.championId)
  }

  let economy: EconomySnapshot | null = outcome.last
    ? { gems: outcome.last.gems, unlockedChampions: outcome.last.unlockedChampions }
    : null
  if (!economy && outcome.refused.length > 0) {
    economy = opts.fetchProfile ? await opts.fetchProfile() : await fetchEconomyProfile(session)
  }

  // Adopt only when the queue is settled. On a network stop the optimistic
  // local state for the remaining intents must survive until the next replay.
  if (economy && (outcome.remaining.length === 0 || outcome.refused.length > 0)) {
    store.adoptServerEconomy(economy)
  }

  return outcome
}
