const SCOPE = new URL(self.registration.scope)
const BUILD_ASSETS = /* BUILD_ASSETS */ []
const BUILD_ID = /* BUILD_ID */ 'development'
const CACHE_NAME = `sign-language-planet-v4:${BUILD_ID}:${SCOPE.pathname}`
const scoped = (path) => new URL(path, SCOPE).href
const ENTRY = scoped('index.html')
const CORE_ASSETS = [
  '',
  'index.html',
  'sign.svg',
  'manifest.webmanifest',
  'examples/thumbs-up.jpg',
  'ai/hand_landmarker.task',
  'ai/wasm/vision_wasm_internal.js',
  'ai/wasm/vision_wasm_internal.wasm',
  'ai/wasm/vision_wasm_nosimd_internal.js',
  'ai/wasm/vision_wasm_nosimd_internal.wasm',
  'ai/wasm/vision_wasm_module_internal.js',
  'ai/wasm/vision_wasm_module_internal.wasm',
].map(scoped)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    const response = await fetch(ENTRY)
    if (!response.ok) throw new Error('无法缓存应用入口')
    const html = await response.text()
    const hashedAssets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => new URL(match[1], SCOPE))
      .filter((url) => url.origin === SCOPE.origin && url.pathname.startsWith(scoped('assets/').replace(SCOPE.origin, '')))
      .map((url) => url.href)
    await cache.addAll([...new Set([...CORE_ASSETS, ...BUILD_ASSETS.map(scoped), ...hashedAssets])])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter((key) => /^sign-language-planet-v\d+:/.test(key)
        && key.endsWith(':' + SCOPE.pathname) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.ok || response.status === 404) return response
      } catch {
        // Fall back to the canonical app shell, not a previously visited route.
      }
      const cache = await caches.open(CACHE_NAME)
      return (await cache.match(ENTRY, { ignoreVary: true }))
        || (await cache.match(scoped(''), { ignoreVary: true }))
        || Response.error()
    })())
    return
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const cached = await cache.match(request, { ignoreVary: true })
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok) await cache.put(request, response.clone())
    return response
  })())
})
