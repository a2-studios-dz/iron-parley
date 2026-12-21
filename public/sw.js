/**
 * Iron Parley service worker.
 * The build injects a version hash and the full precache list (see
 * scripts/build-sw-manifest.mjs), so every shipped screen works offline.
 *
 * - Navigations: network first, cached shell when offline.
 * - Same-origin static files: cache first.
 * - API, auth, JSON and WebSocket traffic is never cached.
 */

const VERSION = /* INJECT_VERSION */ 'iron-parley-v1' /* END_VERSION */
const PRECACHE = /* INJECT_PRECACHE */ ['/', '/manifest.webmanifest', '/favicon.svg'] /* END_PRECACHE */

const PRECACHE_CACHE = `${VERSION}-precache`
const STATIC = `${VERSION}-static`

/**
 * Store a decoded body with clean headers.
 * Keeping Content-Encoding/Content-Length on a cached (already decoded)
 * response breaks module-script loading when served offline.
 */
async function putClean(cache, request, response) {
  const headers = new Headers()
  const contentType = response.headers.get('content-type')
  if (contentType) headers.set('content-type', contentType)
  const body = await response.arrayBuffer()
  await cache.put(
    request,
    new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    }),
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE_CACHE)
      // One missing file must not fail the whole install.
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'no-cache' })
            if (response.ok) await putClean(cache, url, response)
          } catch {
            // Retried at runtime.
          }
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

const STATIC_RE = /\.(js|css|woff2?|ttf|webp|png|jpe?g|svg|mp3|wav|ogg|webmanifest)$/i

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          void caches.open(STATIC).then((cache) => cache.put('/', copy))
          return response
        })
        .catch(async () => (await caches.match('/')) ?? Response.error()),
    )
    return
  }

  if (!STATIC_RE.test(url.pathname)) return

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone()
            void caches
              .open(STATIC)
              .then((cache) => putClean(cache, request, copy))
              .catch(() => {})
          }
          return response
        }),
    ),
  )
})
