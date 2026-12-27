const CACHE = 'travel-map-v3'

const OFFLINE_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Travel Map</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#030712;color:#fff;font-family:system-ui,sans-serif}
main{padding:24px;max-width:320px;text-align:center}
h1{font-size:20px;font-weight:600;margin:0 0 8px}
p{font-size:14px;color:rgba(255,255,255,.6);margin:0 0 20px}
a,button{display:inline-block;margin:0 4px;padding:8px 16px;border-radius:9999px;font:600 14px system-ui,sans-serif;text-decoration:none;cursor:pointer}
button{background:#fbbf24;color:#030712;border:0}
a{color:rgba(255,255,255,.7);border:1px solid rgba(255,255,255,.15)}
</style>
</head>
<body><main>
<h1>No connection</h1>
<p>Not saved on this device. Open it once with signal.</p>
<button onclick="location.reload()">Try again</button><a href="/?trips">Trips</a>
</main></body>
</html>`

const offlinePage = () => new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })

// A page is kept under its path alone: the trip page rewrites its own query
// string on every tap, so a refresh never asks for the address it was saved at.
const PAGE_MATCH = { ignoreSearch: true, ignoreVary: true }

async function savePage(path, files) {
  const cache = await caches.open(CACHE)
  try {
    const page = await fetch(path, { credentials: 'same-origin' })
    if (page.ok && !page.redirected) await cache.put(path, page)
  } catch {}
  await Promise.all(files.map(async file => {
    if (await cache.match(file)) return
    try {
      const response = await fetch(file)
      if (response.ok) await cache.put(file, response)
    } catch {}
  }))
}

self.addEventListener('message', event => {
  const data = event.data
  if (!data || data.type !== 'save-page' || typeof data.path !== 'string' || !data.path.startsWith('/')) return
  const files = Array.isArray(data.files) ? data.files.filter(f => typeof f === 'string' && f.startsWith('/_next/')) : []
  event.waitUntil(savePage(data.path, files))
})

const APP_SHELL = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(APP_SHELL))
  )
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method !== 'GET') return

  // External images (Notion covers, etc.) - cache-first
  if (url.origin !== location.origin) {
    if (request.destination === 'image' || url.hostname.includes('notion') || url.hostname.includes('amazonaws.com')) {
      event.respondWith(
        caches.match(request).then(cached => {
          if (cached) return cached
          return fetch(request).then(response => {
            if (response.ok) {
              const clone = response.clone()
              caches.open(CACHE).then(cache => cache.put(request, clone))
            }
            return response
          }).catch(() => new Response('', { status: 408 }))
        })
      )
    }
    return
  }

  // /_next/static/ - immutable assets, cache-first
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(response => {
          if (response.ok) {
            const clone = response.clone()
            caches.open(CACHE).then(cache => cache.put(request, clone))
          }
          return response
        })
      })
    )
    return
  }

  // API routes (/api/) - stale-while-revalidate
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      caches.open(CACHE).then(cache =>
        cache.match(request).then(cached => {
          const fetchPromise = fetch(request).then(response => {
            if (response.ok) {
              cache.put(request, response.clone())
            }
            return response
          }).catch(() => {
            if (cached) return cached
            return new Response(JSON.stringify({ error: 'Offline' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            })
          })

          return cached || fetchPromise
        })
      )
    )
    return
  }

  // Navigation (page HTML) - network-first, fall back to cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && !response.redirected) {
            const clone = response.clone()
            caches.open(CACHE).then(cache => cache.put(url.pathname, clone))
          }
          return response
        })
        .catch(() => caches.match(url.pathname, PAGE_MATCH).then(r => r || offlinePage()))
    )
    return
  }

  // Other assets (CSS, JS chunks) - cache-first
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached
      return fetch(request).then(response => {
        if (response.ok && url.pathname.startsWith('/_next/')) {
          const clone = response.clone()
          caches.open(CACHE).then(cache => cache.put(request, clone))
        }
        return response
      })
    })
  )
})
