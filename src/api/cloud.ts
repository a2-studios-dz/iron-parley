/**
 * Cloud API client.
 * Every call is best-effort: the game is fully playable offline and a failed
 * request never touches the local save.
 */

import { apiBase } from './base'

export interface CloudAccount {
  id: string
  kind: 'guest' | 'registered'
  displayName: string
  username: string | null
  publicId: string | null
}

export interface CloudSession {
  accessToken: string
  refreshToken: string
  account: CloudAccount
}

/** Authoritative economy fields shared by the intent and profile endpoints. */
export interface EconomySnapshot {
  gems: number
  unlockedChampions: string[]
}

export interface EconomyIntentInput {
  intentId: string
  delta: number
  reason?: string
  championId?: string
}

export interface EconomyIntentResult extends EconomySnapshot {
  intentId: string
  delta: number
  applied: boolean
  replay: boolean
  alreadyOwned?: boolean
  profileVersion: number
}

interface SessionResponse extends CloudSession {
  expiresIn?: number
}

const SESSION_KEY = 'iron-parley-session-v1'
const TIMEOUT_MS = 4500

export class CloudError extends Error {
  status: number
  body: unknown
  constructor(status: number, body: unknown) {
    super(`cloud-${status}`)
    this.status = status
    this.body = body
  }
}

export function loadSession(): CloudSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CloudSession
    return parsed?.accessToken && parsed?.account ? parsed : null
  } catch {
    return null
  }
}

export function saveSession(session: CloudSession | null): void {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // storage unavailable
  }
}

async function fetchJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    })
    const text = await res.text()
    const body = text ? (JSON.parse(text) as unknown) : null
    if (!res.ok) throw new CloudError(res.status, body)
    return body as T
  } finally {
    window.clearTimeout(timer)
  }
}

async function refreshSession(session: CloudSession): Promise<CloudSession> {
  try {
    const res = await fetchJson<SessionResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    })
    const next: CloudSession = {
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      account: res.account,
    }
    saveSession(next)
    return next
  } catch (err) {
    if (err instanceof CloudError && err.status === 401) saveSession(null)
    throw err
  }
}

async function authFetch<T>(
  path: string,
  init: RequestInit,
  session: CloudSession,
  retry = true,
): Promise<T> {
  try {
    return await fetchJson<T>(path, {
      ...init,
      headers: { ...(init.headers ?? {}), authorization: `Bearer ${session.accessToken}` },
    })
  } catch (err) {
    if (retry && err instanceof CloudError && err.status === 401) {
      const next = await refreshSession(session)
      return authFetch<T>(path, init, next, false)
    }
    throw err
  }
}

/** Reuse the saved session or silently create a guest one. */
export async function ensureGuestSession(): Promise<CloudSession> {
  const existing = loadSession()
  if (existing) return existing
  const res = await fetchJson<SessionResponse>('/auth/guest', {
    method: 'POST',
    body: JSON.stringify({}),
  })
  const session: CloudSession = {
    accessToken: res.accessToken,
    refreshToken: res.refreshToken,
    account: res.account,
  }
  saveSession(session)
  return session
}

export async function migrateLocalProfile(
  session: CloudSession,
  data: unknown,
): Promise<{ version: number; data: unknown }> {
  return authFetch('/profile/migrate', { method: 'POST', body: JSON.stringify({ data }) }, session)
}

/** Apply one offline economy intent exactly once. */
export async function postEconomyIntent(
  session: CloudSession,
  intent: EconomyIntentInput,
): Promise<EconomyIntentResult> {
  return authFetch(
    '/economy/intent',
    { method: 'POST', body: JSON.stringify(intent) },
    session,
  )
}

/** Authoritative gems/unlocks, used after a refusal or when no intent replied. */
export async function fetchEconomyProfile(
  session: CloudSession,
): Promise<EconomySnapshot | null> {
  const row = await authFetch<{ data?: Record<string, unknown> } | null>(
    '/profile',
    { method: 'GET' },
    session,
  )
  if (!row) return null
  const data = row.data ?? {}
  return {
    gems:
      typeof data.gems === 'number' && Number.isFinite(data.gems)
        ? Math.max(0, Math.floor(data.gems))
        : 0,
    unlockedChampions: Array.isArray(data.unlockedChampions)
      ? [...new Set(data.unlockedChampions.filter((v): v is string => typeof v === 'string'))]
      : [],
  }
}

export async function registerCloud(
  session: CloudSession,
  input: { username: string; password: string },
): Promise<CloudSession> {
  const res = await fetchJson<SessionResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      guestId: session.account.kind === 'guest' ? session.account.id : undefined,
    }),
  })
  const next = { accessToken: res.accessToken, refreshToken: res.refreshToken, account: res.account }
  saveSession(next)
  return next
}

export async function loginCloud(username: string, password: string): Promise<CloudSession> {
  const res = await fetchJson<SessionResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
  const next = { accessToken: res.accessToken, refreshToken: res.refreshToken, account: res.account }
  saveSession(next)
  return next
}

/* ------------------------------------------------------------------ */
/* Friends and duel invitations                                        */
/* ------------------------------------------------------------------ */

export interface FriendEntry {
  accountId: string
  displayName: string
  username: string | null
  publicId: string | null
  online: boolean
  lastSeenAt: string | null
}

export interface FriendLists {
  friends: FriendEntry[]
  incoming: FriendEntry[]
  outgoing: FriendEntry[]
}

export interface FriendInvite {
  id: string
  fromAccountId: string
  fromName: string
  roomCode: string
  createdAt: string
  expiresAt: string
  expiresInMs: number
}

const requireSession = (): CloudSession => {
  const session = loadSession()
  if (!session) throw new CloudError(401, { error: 'signed-out' })
  return session
}

/* ------------------------------------------------------------------ */
/* Redeem codes                                                       */
/* ------------------------------------------------------------------ */

export interface RedeemResult {
  /** Gems granted by this code. */
  gems: number
  /** Authoritative server balance after the grant. */
  balance: number
}

/** Redeem one code on the signed-in account. The server grants the gems. */
export async function redeemCode(code: string): Promise<RedeemResult> {
  const res = await authFetch<{ ok: true; gems: number; balance: number }>(
    '/redeem',
    { method: 'POST', body: JSON.stringify({ code }) },
    requireSession(),
  )
  return { gems: res.gems, balance: res.balance }
}

export async function fetchFriends(): Promise<FriendLists> {
  return authFetch('/friends', { method: 'GET' }, requireSession())
}

export async function addFriend(query: string): Promise<FriendEntry> {
  const res = await authFetch<{ friend: FriendEntry }>(
    '/friends/request',
    { method: 'POST', body: JSON.stringify({ query }) },
    requireSession(),
  )
  return res.friend
}

export async function respondFriend(accountId: string, accept: boolean): Promise<FriendEntry> {
  const res = await authFetch<{ friend: FriendEntry }>(
    '/friends/respond',
    { method: 'POST', body: JSON.stringify({ accountId, accept }) },
    requireSession(),
  )
  return res.friend
}

export async function removeFriend(accountId: string): Promise<void> {
  await authFetch(
    `/friends/${encodeURIComponent(accountId)}`,
    { method: 'DELETE' },
    requireSession(),
  )
}

export async function fetchInvites(): Promise<FriendInvite[]> {
  const res = await authFetch<{ invites: FriendInvite[] }>(
    '/friends/invites',
    { method: 'GET' },
    requireSession(),
  )
  return res.invites
}

export async function sendInvite(friendId: string, roomCode: string): Promise<FriendInvite> {
  const res = await authFetch<{ invite: FriendInvite }>(
    '/friends/invite',
    { method: 'POST', body: JSON.stringify({ friendId, roomCode }) },
    requireSession(),
  )
  return res.invite
}

export async function respondInvite(
  inviteId: string,
  accept: boolean,
): Promise<{ status: 'accepted' | 'declined'; roomCode: string | null }> {
  return authFetch(
    `/friends/invites/${encodeURIComponent(inviteId)}/respond`,
    { method: 'POST', body: JSON.stringify({ accept }) },
    requireSession(),
  )
}

export async function logoutCloud(session: CloudSession | null): Promise<void> {
  try {
    if (session) {
      await fetchJson('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      })
    }
  } finally {
    saveSession(null)
  }
}
