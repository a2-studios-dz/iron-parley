/**
 * Online presence, fed by the PvP WebSocket.
 * A socket counts as online while at least one connection is open and the
 * last heartbeat is younger than the timeout, so a dropped connection turns
 * into "offline" even if no close event ever arrives.
 */

const PRESENCE_TIMEOUT_MS = 45_000

interface Entry {
  sockets: number
  lastSeen: number
}

const entries = new Map<string, Entry>()

export function markOnline(accountId: string): void {
  const entry = entries.get(accountId)
  if (entry) {
    entry.sockets += 1
    entry.lastSeen = Date.now()
  } else {
    entries.set(accountId, { sockets: 1, lastSeen: Date.now() })
  }
}

export function markOffline(accountId: string): void {
  const entry = entries.get(accountId)
  if (!entry) return
  entry.sockets -= 1
  entry.lastSeen = Date.now()
  if (entry.sockets <= 0) entries.delete(accountId)
}

/** Called on every message (and the client's periodic ping). */
export function heartbeat(accountId: string): void {
  const entry = entries.get(accountId)
  if (entry) entry.lastSeen = Date.now()
}

export function isOnline(accountId: string, now = Date.now()): boolean {
  const entry = entries.get(accountId)
  return Boolean(entry && entry.sockets > 0 && now - entry.lastSeen < PRESENCE_TIMEOUT_MS)
}

export function lastSeenAt(accountId: string): string | null {
  const entry = entries.get(accountId)
  return entry ? new Date(entry.lastSeen).toISOString() : null
}

/** Test hook: forget every connection. */
export function resetPresence(): void {
  entries.clear()
}

export { PRESENCE_TIMEOUT_MS }
