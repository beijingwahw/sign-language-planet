const CACHE_NAME = 'sign-language-planet-v2'
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/sign.svg',
  '/manifest.webmanifest',
  '/examples/thumbs-up.jpg',
  '/ai/hand_landmarker.task',
  '/ai/wasm/vision_wasm_internal.js',
  '/ai/wasm/vision_wasm_internal.wasm',
  '/ai/wasm/vision_wasm_nosimd_internal.js',
  '/ai/wasm/vision_wasm_nosimd_internal.wasm',
  '/ai/wasm/vision_wasm_module_internal.js',
  '/ai/wasm/vision_wasm_module_internal.wasm',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    const response = await fetch('/index.html')
    if (!response.ok) throw new Error('无法缓存应用入口')
    const html = await response.text()
    const hashedAssets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((path) => path.startsWith('/assets/'))
    await cache.addAll([...CORE_ASSETS, ...hashedAssets])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter((key) => key.startsWith('sign-language-planet-') && key !== CACHE_NAME)
      .map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME)
          await cache.put('/index.html', response.clone())
        }
        return response
      } catch {
        return (await caches.match('/index.html', { ignoreVary: true }))
          || (await caches.match('/', { ignoreVary: true }))
          || Response.error()
      }
    })())
    return
  }

  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreVary: true })
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(request, response.clone())
    }
    return response
  })())
})
