// The static build supplies an exact list. Never store runtime responses.
const prefix = 'itqan-shell-'
const cacheName = prefix + '__VERSION__'
const assets = new Set(__ASSETS__)
const pages = new Set(__PAGES__)

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...assets].map(path => new Request(path, { cache: 'reload', credentials: 'omit' })))
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('authorization') || request.headers.has('range')) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  const navigation = request.mode === 'navigate' && pages.has(url.pathname.toLowerCase().replace(/\/$/, '') || '/')
  const path = navigation ? '/index.html' : url.pathname
  if (!assets.has(path) || (!navigation && url.search)) return

  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(path)) ?? fetch(request)
  ))
})
