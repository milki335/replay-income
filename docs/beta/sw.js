const prefix = 'replay-' + self.registration.scope + '-'
const version = prefix + '7f9a40eb6900f3901ecb'
const files = ["assets/index-CQnQHtQQ.css","assets/index-DtHvGP86.js","icons/apple-touch-icon.png","icons/r-192.png","icons/r-512.png","icons/r-64.png","index.html","manifest.webmanifest"]
const root = new URL('./', self.location.href)
const allowed = new Set(files.map((path) => new URL(path, root).href))

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll([...allowed].map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })()
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })()
  )
})
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return
  if (url.pathname === root.pathname) url.pathname += 'index.html'
  url.search = ''
  if (!allowed.has(url.href)) return
  event.respondWith(
    caches
      .open(version)
      .then((cache) => cache.match(url.href))
      .then((hit) => hit || fetch(event.request))
  )
})
