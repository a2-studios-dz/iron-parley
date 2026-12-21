/**
 * One place for the backend origin (HTTP and WebSocket).
 *
 * Resolution order:
 *   1. the runtime override saved from Settings (localStorage) — no rebuild,
 *      survives restarts, and is what a deployed client should use;
 *   2. the build-time `VITE_BACKEND_URL` (legacy alias `VITE_API_URL`);
 *   3. `http://<page host>:8791` only in the Vite dev server;
 *   4. the public backend below (release default).
 *
 * Nothing here is required to play: PvE never touches the backend, and every
 * cloud call is best-effort with a short timeout.
 */

export const BACKEND_URL_STORAGE_KEY = 'iron-parley-backend-url'

/**
 * Public backend for release builds. Free Render instance: it sleeps after
 * ~15 minutes idle, so the first connect can take ~50 s while it cold-starts.
 */
export const DEFAULT_BACKEND_URL = 'https://iron-parley-server.onrender.com'

/** Trim, add https:// when the scheme is missing, reject non-http(s). */
export function normalizeBackendUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return `${url.origin}${url.pathname === '/' ? '' : url.pathname}`.replace(/\/$/, '')
  } catch {
    return null
  }
}

/** The saved override, or null when Settings still holds the default. */
export function loadBackendUrl(): string | null {
  try {
    return normalizeBackendUrl(localStorage.getItem(BACKEND_URL_STORAGE_KEY))
  } catch {
    return null
  }
}

/** Save (or clear with null) the override. Takes effect on the next call. */
export function saveBackendUrl(value: string | null): void {
  try {
    const normalized = normalizeBackendUrl(value)
    if (normalized) localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized)
    else localStorage.removeItem(BACKEND_URL_STORAGE_KEY)
  } catch {
    // storage unavailable: this session keeps the default
  }
}

/** The built-in default when no override is saved. */
export function defaultBackendUrl(): string {
  const configured =
    normalizeBackendUrl(import.meta.env.VITE_BACKEND_URL as string | undefined) ??
    normalizeBackendUrl(import.meta.env.VITE_API_URL as string | undefined)
  if (configured) return configured
  // Dev server only: talk to the local Fastify instance on the usual port.
  if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.hostname) {
    return `http://${window.location.hostname}:8791`
  }
  return DEFAULT_BACKEND_URL
}

/** Live backend origin: read at call time so Settings applies immediately. */
export function apiBase(): string {
  return loadBackendUrl() ?? defaultBackendUrl()
}

/** WebSocket endpoint for the PvP hub. */
export function wsUrl(): string {
  return `${apiBase().replace(/^http/, 'ws')}/ws`
}

/** True when the client points at a placeholder or nothing real. */
export function isPlaceholderBackend(): boolean {
  const base = apiBase()
  return !base || /YOUR-BACKEND/i.test(base)
}
