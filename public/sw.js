const SCOPE = new URL(self.registration.scope)
const BUILD_ASSETS = /* BUILD_ASSETS */ []
const BUILD_ID = /* BUILD_ID */ 'development'
const AI_ASSETS = /* AI_ASSETS */ []
const AI_ID = /* AI_ID */ 'development'
const CACHE_NAME = `sign-language-planet-v5:${BUILD_ID}:${SCOPE.pathname}`
const AI_CACHE_NAME = `sign-language-planet-ai:${AI_ID}:${SCOPE.pathname}`
const scoped = (path) => new URL(path, SCOPE).href
const ENTRY = scoped('index.html')
const CORE_ASSETS = [
  '',
  'index.html',
  'sign.svg',
  'manifest.webmanifest',
  'examples/thumbs-up.jpg',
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

const AI_URLS = new Set(AI_ASSETS.map((asset) => scoped(asset.path)))
let preparingAI = null

async function shellCacheStatus() {
  const cache = await caches.open(CACHE_NAME)
  const present = await Promise.all([...new Set([...CORE_ASSETS, ...BUILD_ASSETS.map(scoped)])].map((url) => cache.match(url)))
  return { complete: present.every(Boolean) }
}

async function aiCacheStatus() {
  const cache = await caches.open(AI_CACHE_NAME)
  const present = await Promise.all(AI_ASSETS.map((asset) => cache.match(scoped(asset.path))))
  return {
    totalBytes: AI_ASSETS.reduce((sum, asset) => sum + asset.bytes, 0),
    missingBytes: AI_ASSETS.reduce((sum, asset, index) => sum + (present[index] ? 0 : asset.bytes), 0),
    complete: AI_ASSETS.length > 0 && present.every(Boolean),
  }
}

async function prepareAI() {
  const cache = await caches.open(AI_CACHE_NAME)
  const missing = []
  for (const url of AI_URLS) {
    if (!await cache.match(url)) missing.push(url)
  }
  if (missing.length) await cache.addAll(missing)
  return aiCacheStatus()
}

// Preserve prior downloads only when their bytes match the current release.
// The shell can still activate if storage, migration or hashing fails.
async function restoreLegacyAI(keys) {
  const legacyNames = keys.filter((key) => key.startsWith('sign-language-planet-v4:') && key.endsWith(':' + SCOPE.pathname))
  if (!legacyNames.length) return
  const target = await caches.open(AI_CACHE_NAME)
  for (const name of legacyNames) {
    const legacy = await caches.open(name)
    for (const asset of AI_ASSETS) {
      const url = scoped(asset.path)
      if (await target.match(url)) continue
      const response = await legacy.match(url)
      if (!response?.ok) continue
      const bytes = await response.clone().arrayBuffer()
      if (bytes.byteLength !== asset.bytes) continue
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
      if (hex === asset.sha256) await target.put(url, response)
    }
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    let keepLegacy = false
    try { await restoreLegacyAI(keys) } catch {
      // A failed AI migration must not prevent lessons becoming available or
      // erase a previous download (for example during a quota failure).
      keepLegacy = true
    }
    await Promise.all(keys
      .filter((key) => (/^sign-language-planet-v\d+:/.test(key) || key.startsWith('sign-language-planet-ai:'))
        && key.endsWith(':' + SCOPE.pathname) && key !== CACHE_NAME && key !== AI_CACHE_NAME
        && !(keepLegacy && key.startsWith('sign-language-planet-v4:')))
      .map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  const port = event.ports[0]
  if (!port || !['shell-cache-status', 'ai-cache-status', 'prepare-ai-cache'].includes(event.data?.type)) return
  event.waitUntil((async () => {
    try {
      if (event.data.type === 'prepare-ai-cache' && !preparingAI) {
        preparingAI = prepareAI().finally(() => { preparingAI = null })
      }
      const status = await (event.data.type === 'prepare-ai-cache' ? preparingAI : event.data.type === 'shell-cache-status' ? shellCacheStatus() : aiCacheStatus())
      port.postMessage({ ok: true, status })
    } catch {
      port.postMessage({ ok: false })
    }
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
    let cache
    try {
      cache = await caches.open(AI_URLS.has(url.href) ? AI_CACHE_NAME : CACHE_NAME)
      const cached = await cache.match(request, { ignoreVary: true })
      if (cached) return cached
    } catch {
      // Cache access may be restricted; ordinary online learning still works.
    }
    const response = await fetch(request)
    if (cache && response.ok) {
      try { await cache.put(request, response.clone()) } catch {
        // A storage quota failure must not break an otherwise online resource.
      }
    }
    return response
  })())
})
