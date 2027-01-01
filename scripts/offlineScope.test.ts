import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { describeOfflineAI, renderOfflineWorker } from './offlineBuild.ts'

const template = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const payload = (path: string) => Buffer.from('fixture:' + path)
const aiAssets = describeOfflineAI(payload)
const source = renderOfflineWorker(template, ['assets/app.js', 'assets/PracticePage-lazy.js', 'assets/app.css'], aiAssets)
const buildId = JSON.parse(source.match(/const BUILD_ID = ("[^"]+")/)![1])
const aiId = JSON.parse(source.match(/const AI_ID = ("[^"]+")/)![1])

function harness(scope: string) {
  const handlers = new Map<string, (event: any) => void>()
  const requests: string[] = []
  const batches: string[][] = []
  const deleted: string[] = []
  const contents = new Map<string, Map<string, Response>>()
  const pathname = new URL(scope).pathname
  const cacheName = 'sign-language-planet-v5:' + buildId + ':' + pathname
  const aiCacheName = 'sign-language-planet-ai-verified-v1:' + aiId + ':' + pathname
  const legacy = 'sign-language-planet-v4:legacy:' + pathname
  const unverified = 'sign-language-planet-ai:' + aiId + ':' + pathname
  const entry = new URL('index.html', scope).href
  let offline = false, rejectAI = false, rejectPut = false, claimed = false
  const wrongBodies = new Map<string, Uint8Array | string>()
  const maps = (name: string) => {
    if (!contents.has(name)) contents.set(name, new Map())
    return contents.get(name)!
  }
  function network(url: string) {
    requests.push(url)
    if (offline || (rejectAI && url.includes('/ai/'))) throw new Error('offline or AI unavailable')
    if (wrongBodies.has(url)) return new Response(wrongBodies.get(url))
    return new Response(url === entry
      ? '<script src="' + new URL('assets/app.js', scope).pathname + '"></script><link href="/other/assets/no.css"><script src="https://outside.example/assets/no.js"></script>'
      : payload(url.slice(scope.length)))
  }
  function open(name: string) {
    const items = maps(name)
    return {
      addAll: async (urls: string[]) => {
        batches.push([...urls])
        const entries = urls.map((url) => [url, network(url)] as const)
        for (const [url, response] of entries) items.set(url, response)
      },
      match: async (input: string | { url: string }) => items.get(typeof input === 'string' ? input : input.url)?.clone(),
      put: async (input: string | { url: string }, response: Response) => {
        if (rejectPut) throw new Error('quota')
        items.set(typeof input === 'string' ? input : input.url, response)
      },
    }
  }
  let digests = 0
  runInNewContext(source, {
    URL, Response, Uint8Array, crypto: {subtle:{digest:async(...args:Parameters<typeof webcrypto.subtle.digest>)=>{digests++;return webcrypto.subtle.digest(...args)}}},
    self: {
      registration: { scope },
      addEventListener: (name: string, listener: (event: any) => void) => handlers.set(name, listener),
      skipWaiting: async () => {},
      clients: { claim: async () => { claimed = true } },
    },
    caches: {
      open: async (name: string) => open(name),
      keys: async () => [...contents.keys()],
      delete: async (name: string) => { deleted.push(name); return contents.delete(name) },
    },
    fetch: async (request: string | { url: string }) => network(typeof request === 'string' ? request : request.url),
  })
  async function lifecycle(name: string) {
    let waiting: Promise<unknown> | undefined
    handlers.get(name)!({ waitUntil: (promise: Promise<unknown>) => { waiting = promise } })
    await waiting
  }
  async function fetchEvent(url: string, mode: string) {
    let response: Promise<Response> | undefined
    handlers.get('fetch')!({ request: { url, method: 'GET', mode }, respondWith: (promise: Promise<Response>) => { response = promise } })
    return await response
  }
  async function message(type: string) {
    let waiting: Promise<unknown> | undefined, result: any
    handlers.get('message')!({
      data: { type },
      ports: [{ postMessage: (reply: unknown) => { result = JSON.parse(JSON.stringify(reply)) } }],
      waitUntil: (promise: Promise<unknown>) => { waiting = promise },
    })
    await waiting
    return result
  }
  return {
    requests, batches, deleted, contents, lifecycle, fetchEvent, message, cacheName, aiCacheName, legacy, unverified, maps, wrongBodies, digests:()=>digests,
    goOffline: () => { offline = true }, goOnline: () => { offline = false },
    rejectAI: (value: boolean) => { rejectAI = value }, rejectPut: (value: boolean) => { rejectPut = value },
    claimed: () => claimed,
  }
}

test('offline curriculum installs independently of AI and uses scoped hashed assets', async () => {
  const base = 'https://example.test/sign-language-planet/'
  const h = harness(base)
  h.rejectAI(true)
  h.maps('sign-language-planet-v2:' + new URL(base).pathname)
  h.maps('sign-language-planet-v2:/other/')
  assert.deepEqual(await h.message('shell-cache-status'),{ok:true,status:{complete:false}})
  await h.lifecycle('install')
  assert.deepEqual(await h.message('shell-cache-status'),{ok:true,status:{complete:true}})
  const assets = h.batches.flat()
  assert.ok(assets.includes(base + 'assets/app.js'))
  assert.ok(assets.includes(base + 'assets/PracticePage-lazy.js'))
  assert.ok(assets.includes(base + 'assets/app.css'))
  assert.ok(assets.includes(base + 'examples/thumbs-up.jpg'))
  assert.ok(assets.every((url) => url.startsWith(base) && !url.includes('/ai/')))
  assert.deepEqual([...h.contents.keys()].sort(), [h.cacheName, 'sign-language-planet-v2:/other/', 'sign-language-planet-v2:/sign-language-planet/'].sort())
  await h.lifecycle('activate')
  assert.deepEqual(h.deleted, ['sign-language-planet-v2:/sign-language-planet/'])
  assert.equal(h.claimed(), true)
  h.contents.get(h.cacheName)!.delete(base+'assets/PracticePage-lazy.js')
  assert.deepEqual(await h.message('shell-cache-status'),{ok:true,status:{complete:false}})
  h.goOffline()
  assert.match(await (await h.fetchEvent(base + 'lessons', 'navigate'))!.text(), /assets\/app.js/)
  assert.equal(await h.fetchEvent('https://example.test/other/', 'navigate'), undefined)
  assert.equal((await h.message('ai-cache-status')).status.complete, false)
  assert.deepEqual(await h.message('prepare-ai-cache'), { ok: false })
  assert.match(await (await h.fetchEvent(base + 'practice', 'navigate'))!.text(), /assets\/app.js/)
})

test('explicit AI preparation retries only missing variants and shares downloaded bytes across shell builds', async () => {
  const base = 'https://root.example/'
  const h = harness(base)
  await h.lifecycle('install')
  await h.lifecycle('activate')
  const model = base + aiAssets[0].path
  const initial = await h.message('ai-cache-status')
  assert.equal(initial.status.totalBytes, initial.status.missingBytes)
  assert.equal(initial.status.complete, false)
  await h.fetchEvent(model, 'same-origin')
  assert.equal((await h.message('ai-cache-status')).status.missingBytes, initial.status.totalBytes - aiAssets[0].bytes)
  h.rejectAI(true)
  assert.deepEqual(await h.message('prepare-ai-cache'), { ok: false })
  assert.equal((await h.message('ai-cache-status')).status.complete, false)
  h.rejectAI(false)
  const requestStart=h.requests.length
  const [one, two] = await Promise.all([h.message('prepare-ai-cache'), h.message('prepare-ai-cache')])
  assert.equal(one.status.complete, true)
  assert.deepEqual(one, two)
  assert.deepEqual(h.requests.slice(requestStart), aiAssets.slice(1).map((asset) => base + asset.path))
  assert.equal(h.batches.length, 1) // only shell uses addAll
  assert.equal(h.contents.get(h.aiCacheName)!.size, 7)
  h.goOffline()
  assert.equal((await (await h.fetchEvent(model, 'same-origin'))!.text()), payload(aiAssets[0].path).toString())
  assert.match(await (await h.fetchEvent(base + 'practice', 'navigate'))!.text(), /assets\/app.js/)
})

test('legacy AI migration keeps exact bytes only; quota failure does not block shell or online responses', async () => {
  const base = 'https://example.test/sign-language-planet/'
  const h = harness(base)
  h.maps(h.legacy).set(base + aiAssets[0].path, new Response(payload(aiAssets[0].path)))
  h.maps(h.legacy).set(base + aiAssets[1].path, new Response(Buffer.alloc(aiAssets[1].bytes, 65)))
  await h.lifecycle('install')
  await h.lifecycle('activate')
  assert.equal(h.contents.get(h.aiCacheName)!.has(base + aiAssets[0].path), true)
  assert.equal(h.contents.get(h.aiCacheName)!.has(base + aiAssets[1].path), false)
  assert.deepEqual(h.deleted, [h.legacy])
  assert.equal(h.claimed(), true)
  h.rejectPut(true)
  assert.equal((await h.fetchEvent(base + aiAssets[1].path, 'same-origin'))!.ok, true)
  assert.equal((await h.message('ai-cache-status')).status.complete, false)
  const quota = harness(base)
  quota.maps(quota.legacy).set(base + aiAssets[0].path, new Response(payload(aiAssets[0].path)))
  await quota.lifecycle('install')
  quota.rejectPut(true)
  await quota.lifecycle('activate')
  assert.equal(quota.claimed(), true)
  assert.equal(quota.contents.has(quota.legacy), true, 'failed migration erased previous AI cache')
  quota.goOffline()
  assert.match(await (await quota.fetchEvent(base + 'review', 'navigate'))!.text(), /assets\/app.js/)
})

test('shell changes preserve AI identity; any AI asset change changes the package and worker identities', () => {
  const one = renderOfflineWorker(template, ['assets/PracticePage-old.js', 'assets/app.js'], aiAssets)
  const same = renderOfflineWorker(template, ['assets/app.js', 'assets/PracticePage-old.js'], aiAssets)
  const next = renderOfflineWorker(template, ['assets/PracticePage-new.js', 'assets/app.js'], aiAssets)
  const newAI = renderOfflineWorker(template, ['assets/PracticePage-new.js', 'assets/app.js'], describeOfflineAI((path) => Buffer.from('changed:' + path)))
  assert.equal(one, same)
  assert.notEqual(one.match(/const BUILD_ID = (.*)/)![1], next.match(/const BUILD_ID = (.*)/)![1])
  assert.equal(one.match(/const AI_ID = (.*)/)![1], next.match(/const AI_ID = (.*)/)![1])
  assert.notEqual(next.match(/const AI_ID = (.*)/)![1], newAI.match(/const AI_ID = (.*)/)![1])
  assert.notEqual(next.match(/const BUILD_ID = (.*)/)![1], newAI.match(/const BUILD_ID = (.*)/)![1])
})

test('quota-constrained retained AI is usable only after exact manifest validation, without fetching or copying', async () => {
  const base = 'https://example.test/sign-language-planet/'
  const h = harness(base)
  for (const asset of aiAssets) h.maps(h.legacy).set(base + asset.path, new Response(payload(asset.path)))
  await h.lifecycle('install')
  h.rejectPut(true)
  await h.lifecycle('activate')
  assert.equal(h.claimed(), true)
  assert.ok(h.contents.has(h.legacy))
  assert.equal(h.contents.get(h.aiCacheName)!.size, 0)
  h.goOffline()
  const prior=h.requests.length
  const status=(await h.message('ai-cache-status')).status
  assert.equal(status.complete,true)
  assert.equal(status.missingBytes,0)
  assert.equal(status.legacyBytes,status.totalBytes)
  assert.deepEqual((await h.message('prepare-ai-cache')).status,status)
  for (const asset of aiAssets) {
    assert.equal(await (await h.fetchEvent(base+asset.path,'same-origin'))!.text(),payload(asset.path).toString())
  }
  assert.equal(h.requests.length,prior)
  assert.equal((await h.message('shell-cache-status')).status.complete,true)
  // Do not trust a previous verification if the retained entry changes.
  const asset=aiAssets[0]
  h.maps(h.legacy).set(base+asset.path,new Response(Buffer.alloc(asset.bytes,65)))
  assert.equal((await h.message('ai-cache-status')).status.missingBytes,asset.bytes)
  assert.equal((await h.message('ai-cache-status')).status.complete,false)
  await assert.rejects(h.fetchEvent(base+asset.path,'same-origin'))
  h.goOnline()
  assert.equal((await h.fetchEvent(base+asset.path,'same-origin'))!.ok,true)
  assert.equal(h.contents.has(h.legacy),true)
})


test('ordinary HTTP-success wrong bytes cannot poison readiness or inference; retry fetches only the missing item',async()=>{
  const base='https://example.test/sign-language-planet/'
  const h=harness(base)
  await h.lifecycle('install')
  await h.lifecycle('activate')
  const model=base+aiAssets[0].path
  const last=base+aiAssets.at(-1)!.path
  h.wrongBodies.set(model,'<html>maintenance</html>')
  await assert.rejects(h.fetchEvent(model,'same-origin'),/verification failed/)
  assert.equal((await h.message('ai-cache-status')).status.missingBytes,aiAssets.reduce((sum,a)=>sum+a.bytes,0))
  h.wrongBodies.delete(model)
  h.wrongBodies.set(last,Buffer.alloc(aiAssets.at(-1)!.bytes,65))
  assert.deepEqual(await h.message('prepare-ai-cache'),{ok:false})
  const partial=await h.message('ai-cache-status')
  assert.equal(partial.status.complete,false)
  assert.equal(partial.status.missingBytes,aiAssets.at(-1)!.bytes)
  assert.equal(h.contents.get(h.aiCacheName)!.size,6)
  assert.equal(h.contents.get(h.aiCacheName)!.has(last),false)
  h.wrongBodies.delete(last)
  const start=h.requests.length
  assert.equal((await h.message('prepare-ai-cache')).status.complete,true)
  assert.deepEqual(h.requests.slice(start),[last])
  const digests=h.digests()
  await h.message('ai-cache-status')
  await h.message('ai-cache-status')
  assert.equal(h.digests(),digests,'verified ordinary cache should not rehash its full pack every poll')
  h.goOffline()
  assert.equal(await (await h.fetchEvent(last,'same-origin'))!.text(),payload(aiAssets.at(-1)!.path).toString())
  assert.match(await (await h.fetchEvent(base+'review','navigate'))!.text(),/assets\/app.js/)
})

test('unverified previous AI namespace is revalidated asset by asset and never trusted by URL presence',async()=>{
  const base='https://example.test/sign-language-planet/'
  const h=harness(base)
  const first=base+aiAssets[0].path,second=base+aiAssets[1].path
  h.maps(h.unverified).set(first,new Response(payload(aiAssets[0].path)))
  h.maps(h.unverified).set(second,new Response(Buffer.alloc(aiAssets[1].bytes,65)))
  await h.lifecycle('install')
  await h.lifecycle('activate')
  assert.equal(h.contents.get(h.aiCacheName)!.size,1)
  assert.ok(h.contents.get(h.aiCacheName)!.has(first))
  assert.equal(h.contents.get(h.aiCacheName)!.has(second),false)
  assert.ok(h.deleted.includes(h.unverified))
  h.goOffline()
  assert.equal(await (await h.fetchEvent(first,'same-origin'))!.text(),payload(aiAssets[0].path).toString())
  await assert.rejects(h.fetchEvent(second,'same-origin'))
  assert.equal((await h.message('ai-cache-status')).status.complete,false)
})

test('a quota-constrained old unverified namespace keeps only exact bytes usable and does not affect other scopes',async()=>{
  const base='https://example.test/sign-language-planet/'
  const h=harness(base)
  const first=base+aiAssets[0].path,second=base+aiAssets[1].path
  const foreign='sign-language-planet-ai:old:/other/'
  h.maps(foreign).set(second,new Response(payload(aiAssets[1].path)))
  h.maps(h.unverified).set(first,new Response(payload(aiAssets[0].path)))
  h.maps(h.unverified).set(second,new Response(Buffer.alloc(aiAssets[1].bytes,65)))
  await h.lifecycle('install')
  h.rejectPut(true)
  await h.lifecycle('activate')
  assert.equal(h.claimed(),true)
  assert.ok(h.contents.has(h.unverified))
  assert.ok(h.contents.has(foreign))
  assert.deepEqual(h.deleted,[])
  h.goOffline()
  const status=(await h.message('ai-cache-status')).status
  assert.equal(status.legacyBytes,aiAssets[0].bytes)
  assert.equal(status.complete,false)
  assert.equal(await (await h.fetchEvent(first+'?retry=1','same-origin'))!.text(),payload(aiAssets[0].path).toString())
  await assert.rejects(h.fetchEvent(second,'same-origin'))
  assert.equal((await h.message('shell-cache-status')).status.complete,true)
})
