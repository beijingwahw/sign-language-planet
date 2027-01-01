const SCOPE = new URL(self.registration.scope)
const BUILD_ASSETS = /* BUILD_ASSETS */ []
const BUILD_ID = /* BUILD_ID */ 'development'
const AI_ASSETS = /* AI_ASSETS */ []
const AI_ID = /* AI_ID */ 'development'
const CACHE_NAME = `sign-language-planet-v5:${BUILD_ID}:${SCOPE.pathname}`
// Older releases populated the AI cache by URL/status alone. A separate
// admission-version namespace ensures that presence now implies verification.
const AI_CACHE_NAME = `sign-language-planet-ai-verified-v1:${AI_ID}:${SCOPE.pathname}`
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

const AI_BY_URL = new Map(AI_ASSETS.map((asset) => [scoped(asset.path), asset]))
let preparingAI = null
const loadingAI = new Map()

async function shellCacheStatus() {
  const cache = await caches.open(CACHE_NAME)
  const present = await Promise.all([...new Set([...CORE_ASSETS, ...BUILD_ASSETS.map(scoped)])].map((url) => cache.match(url)))
  return { complete: present.every(Boolean) }
}

function isAICache(name) {
  return name.startsWith('sign-language-planet-ai:') || name.startsWith('sign-language-planet-ai-verified-v1:')
}

function legacyCacheNames(keys) {
  return keys.filter((key) => key !== AI_CACHE_NAME && key.endsWith(':' + SCOPE.pathname)
    && (key.startsWith('sign-language-planet-v4:') || isAICache(key)))
}

async function matchesAIManifest(asset, response) {
  if (!response?.ok || response.status !== 200) return false
  const bytes = await response.clone().arrayBuffer()
  if (bytes.byteLength !== asset.bytes) return false
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex === asset.sha256
}

// Check actual bytes, not just the old URL or a cache-name match. Verification
// is repeated on each legacy read, so an evicted or changed response cannot
// inherit an earlier successful check. Only missing current assets need this.
async function verifiedLegacyResponse(asset, names) {
  const url = scoped(asset.path)
  for (const name of names) {
    const legacy = await caches.open(name)
    const response = await legacy.match(url)
    if (await matchesAIManifest(asset, response)) return response
  }
  return undefined
}

// Both explicit preparation and on-demand inference enter this path. A
// malformed HTTP-success body must reach neither the cache nor the learner.
async function loadVerifiedAI(asset, request = scoped(asset.path)) {
  const url = scoped(asset.path)
  let pending = loadingAI.get(url)
  if (!pending) {
    pending = (async () => {
      let cache
      try {
        cache = await caches.open(AI_CACHE_NAME)
        const cached = await cache.match(url)
        if (cached) return cached
      } catch {
        // A denied cache does not prevent verified online inference.
      }
      try {
        const legacy = await verifiedLegacyResponse(asset, legacyCacheNames(await caches.keys()))
        if (legacy) return legacy
      } catch {
        // Unverified historical bytes cannot be served.
      }
      // Bypass a stale HTTP cache on retry; the asset's manifest is authoritative.
      const response = await fetch(request, { cache: 'no-store' })
      if (!await matchesAIManifest(asset, response)) throw new Error('AI asset verification failed')
      if (cache) {
        try { await cache.put(url, response.clone()) } catch {
          // Quota failure leaves the online response usable, not offline-ready.
        }
      }
      return response
    })().finally(() => loadingAI.delete(url))
    loadingAI.set(url, pending)
  }
  return pending
}

async function inspectAI(cache) {
  const legacyNames = legacyCacheNames(await caches.keys())
  let legacyBytes = 0
  const missing = []
  for (const asset of AI_ASSETS) {
    const url = scoped(asset.path)
    if (await cache.match(url)) continue
    // Serial checks limit peak memory; don't duplicate verified old assets.
    if (await verifiedLegacyResponse(asset, legacyNames)) legacyBytes += asset.bytes
    else missing.push(asset)
  }
  return { missing, legacyBytes }
}

async function aiCacheStatus() {
  const cache = await caches.open(AI_CACHE_NAME)
  const { missing, legacyBytes } = await inspectAI(cache)
  return {
    totalBytes: AI_ASSETS.reduce((sum, asset) => sum + asset.bytes, 0),
    missingBytes: missing.reduce((sum, asset) => sum + asset.bytes, 0),
    legacyBytes,
    complete: AI_ASSETS.length > 0 && missing.length === 0,
  }
}

async function prepareAI() {
  const cache = await caches.open(AI_CACHE_NAME)
  const { missing } = await inspectAI(cache)
  // Commit each verified item independently; retries only request missing bytes.
  for (const asset of missing) await loadVerifiedAI(asset)
  return aiCacheStatus()
}

// Attempt normal migration; if a copy fails, activation retains the old cache
// and its exact bytes remain usable through the verified legacy read path.
async function restoreLegacyAI(keys) {
  const legacyNames = legacyCacheNames(keys)
  if (!legacyNames.length) return
  const target = await caches.open(AI_CACHE_NAME)
  for (const asset of AI_ASSETS) {
    const url = scoped(asset.path)
    if (await target.match(url)) continue
    const response = await verifiedLegacyResponse(asset, legacyNames)
    if (response) await target.put(url, response)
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
      .filter((key) => (/^sign-language-planet-v\d+:/.test(key) || isAICache(key))
        && key.endsWith(':' + SCOPE.pathname) && key !== CACHE_NAME && key !== AI_CACHE_NAME
        && !(keepLegacy && legacyCacheNames([key]).length))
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

  const asset = AI_BY_URL.get(url.origin + url.pathname)
  if (asset) {
    event.respondWith(loadVerifiedAI(asset, request).then(response => response.clone()))
    return
  }

  event.respondWith((async () => {
    let cache
    try {
      cache = await caches.open(CACHE_NAME)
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
