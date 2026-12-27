import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { renderOfflineWorker } from './offlineBuild.ts'

const template = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const source = renderOfflineWorker(template, ['assets/app.js', 'assets/PracticePage-lazy.js', 'assets/app.css'])
const buildId = JSON.parse(source.match(/const BUILD_ID = ("[^"]+")/)![1])

function harness(scope: string) {
  const handlers = new Map<string, (event: any) => void>()
  const requests: string[] = []
  const assets: string[] = []
  const deleted: string[] = []
  const cacheNames: string[] = []
  let offline = false
  const entry = new URL('index.html', scope).href
  const cache = {
    addAll: async (items: string[]) => { assets.push(...items) },
    match: async (input: string | { url: string }) => (typeof input === 'string' ? input : input.url) === entry ? { shell: true } : undefined,
    put: async () => {},
  }
  const pathname = new URL(scope).pathname
  runInNewContext(source, {
    URL,
    Response,
    self: {
      registration: { scope },
      addEventListener: (name: string, listener: (event: any) => void) => handlers.set(name, listener),
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
    caches: {
      open: async (name: string) => { cacheNames.push(name); return cache },
      keys: async () => ['sign-language-planet-v2:' + pathname, 'sign-language-planet-v4:' + buildId + ':' + pathname, 'sign-language-planet-v2:/other/'],
      delete: async (name: string) => { deleted.push(name) },
    },
    fetch: async (request: string | { url: string }) => {
      requests.push(typeof request === 'string' ? request : request.url)
      if (offline) throw new Error('offline')
      return {
        ok: true,
        text: async () => '<script src="' + new URL('assets/app.js', scope).pathname + '"></script><link href="/other/assets/no.css"><script src="https://outside.example/assets/no.js"></script>',
      }
    },
  })
  async function lifecycle(name: string) {
    let waiting: Promise<unknown> | undefined
    handlers.get(name)!({ waitUntil: (promise: Promise<unknown>) => { waiting = promise } })
    await waiting
  }
  async function navigate(url: string) {
    let response: Promise<unknown> | undefined
    handlers.get('fetch')!({ request: { url, method: 'GET', mode: 'navigate' }, respondWith: (promise: Promise<unknown>) => { response = promise } })
    return response ? await response : undefined
  }
  return { requests, assets, deleted, cacheNames, lifecycle, navigate, goOffline: () => { offline = true } }
}

test('offline worker precaches model, examples and hashed assets relative to Pages scope', async () => {
  const base = 'https://example.test/sign-language-planet/'
  const h = harness(base)
  await h.lifecycle('install')
  assert.deepEqual(h.requests, [base + 'index.html'])
  assert.ok(h.assets.includes(base + 'assets/app.js'))
  assert.ok(h.assets.includes(base + 'assets/PracticePage-lazy.js'))
  assert.ok(h.assets.includes(base + 'assets/app.css'))
  assert.ok(h.assets.includes(base + 'examples/thumbs-up.jpg'))
  assert.ok(h.assets.includes(base + 'ai/hand_landmarker.task'))
  assert.ok(h.assets.includes(base + 'ai/wasm/vision_wasm_internal.wasm'))
  assert.ok(h.assets.every((url) => url.startsWith(base)))
  assert.ok(h.cacheNames.every((name) => name === 'sign-language-planet-v4:' + buildId + ':/sign-language-planet/'))
  await h.lifecycle('activate')
  assert.deepEqual(h.deleted, ['sign-language-planet-v2:/sign-language-planet/'])
  h.goOffline()
  assert.deepEqual(await h.navigate(base + 'lessons'), { shell: true })
  assert.equal(await h.navigate('https://example.test/other/'), undefined)
})

test('offline worker also supports a root installation', async () => {
  const base = 'https://root.example/'
  const h = harness(base)
  await h.lifecycle('install')
  assert.ok(h.assets.includes(base + 'assets/app.js'))
  assert.ok(h.assets.includes(base + 'assets/PracticePage-lazy.js'))
  assert.ok(h.assets.includes(base + 'assets/app.css'))
  assert.ok(h.assets.includes(base + 'ai/hand_landmarker.task'))
  h.goOffline()
  assert.deepEqual(await h.navigate(base + 'practice'), { shell: true })
})

test('a changed lazy bundle changes the worker and cache build identity', () => {
  const one = renderOfflineWorker(template, ['assets/PracticePage-old.js', 'assets/app.js'])
  const same = renderOfflineWorker(template, ['assets/app.js', 'assets/PracticePage-old.js'])
  const next = renderOfflineWorker(template, ['assets/PracticePage-new.js', 'assets/app.js'])
  assert.equal(one, same)
  assert.notEqual(one.match(/const BUILD_ID = (.*)/)![1], next.match(/const BUILD_ID = (.*)/)![1])
})
