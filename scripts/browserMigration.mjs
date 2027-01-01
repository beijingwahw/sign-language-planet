import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rename, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { startPagesPreview } from './pagesPreview.mjs'

// This harness intentionally keeps the same server origin and browser context.
// Pass verified archive roots or exact-SHA rebuilds; never clear storage or
// unregister a worker to force success.
assert.equal(process.argv.length,4,'usage: node scripts/browserMigration.mjs OLD_DIST NEW_DIST')
const [oldRoot,newRoot]=process.argv.slice(2).map(root=>resolve(root))
const [oldWorker,newWorker,newHtml]=await Promise.all([readFile(join(oldRoot,'sw.js'),'utf8'),readFile(join(newRoot,'sw.js'),'utf8'),readFile(join(newRoot,'index.html'),'utf8')])
const id=source=>JSON.parse(source.match(/const BUILD_ID = ("[^"]+")/)[1])
const hash=source=>createHash('sha256').update(source).digest('hex')
const oldId=id(oldWorker),newId=id(newWorker)
assert.ok(oldWorker.includes('sign-language-planet-v4:')&&newWorker.includes('sign-language-planet-v5:'))
assert.notEqual(oldId,newId)
const newEntry=newHtml.match(/<script[^>]+src="([^"]+)"/)[1]
const aiManifest=JSON.parse(newWorker.match(/const AI_ASSETS = (\[.*\])/)[1])
assert.equal(aiManifest.length,7)

const require=createRequire(import.meta.url)
let browser
try {
  const {chromium}=require('playwright')
  browser=await chromium.launch({headless:true,channel:process.env.SLP_BROWSER_CHANNEL==='chrome'?'chrome':undefined})
} catch(error) {
  console.error('WARM MIGRATION UNVERIFIED: Chromium did not start:',error.message)
  process.exit(2)
}
const scratch=await mkdtemp(join(tmpdir(),'slp-migration-'))
let preview
try {
  const pointer=join(scratch,'current')
  await symlink(oldRoot,pointer,'dir')
  preview=await startPagesPreview(pointer)
  assert.equal(hash(await (await fetch(preview.baseURL+'sw.js')).text()),hash(oldWorker))
  const context=await browser.newContext({viewport:{width:320,height:720},serviceWorkers:'allow'})
  const page=await context.newPage()
  const readRecord=()=>page.evaluate(()=>localStorage.getItem('sign-language-planet.progress.v1'))
  const ready=()=>page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:120_000})
  const sample=async()=>{
    await page.goto(preview.baseURL+'practice?lesson=good')
    await page.getByRole('heading',{name:'看见动作，练得更自信'}).waitFor()
    await page.getByRole('button',{name:'示例',exact:true}).click()
    await page.waitForFunction(()=>document.querySelector('.coach-status')?.textContent==='已分析'&&document.querySelector('.coach-feedback')?.getAttribute('aria-busy')==='false',{},{timeout:60_000})
    return page.locator('.coach-feedback').innerText()
  }
  await page.goto(preview.baseURL)
  await ready()
  await page.getByRole('button',{name:'先自己看看',exact:true}).click()
  await page.locator('dialog.guide-modal').waitFor({state:'hidden'})
  const oldCache='sign-language-planet-v4:'+oldId+':/sign-language-planet/'
  const cachedOld=await page.evaluate(async({name,paths})=>{
    if (!(await caches.keys()).includes(name)) return false
    const cache=await caches.open(name)
    for(const path of paths) if(!await cache.match(new URL(path,location.origin+'/sign-language-planet/').href)) return false
    return true
  },{name:oldCache,paths:aiManifest.map(asset=>asset.path)})
  assert.equal(cachedOld,true,'old full AI cache did not install')
  // Create a non-personal synthetic record through the ordinary learning UI.
  await page.goto(preview.baseURL+'lesson/hello')
  await page.getByRole('button',{name:'我学会了，完成本课'}).click()
  await page.getByText('已完成本课，随时可以回来复习',{exact:true}).waitFor()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}').completed?.includes('hello'))
  const before=await readRecord()
  await context.setOffline(true)
  const oldFeedback=await sample()
  assert.equal(await readRecord(),before,'old official sample changed our synthetic record')
  console.log(JSON.stringify({phase:'old-offline',browserVersion:browser.version(),origin:preview.baseURL,workerHash:hash(oldWorker),buildId:oldId,verifiedCacheName:oldCache,feedback:oldFeedback}))
  await context.setOffline(false)

  const networkAI=[]
  const pending=[]
  context.on('requestfinished',request=>{
    if(!request.url().includes('/ai/'))return
    pending.push(request.response().then(response=>{
      if(response&&!response.fromServiceWorker())networkAI.push(new URL(request.url()).pathname)
    }))
  })
  // Atomically swap the directory target while retaining the same listening
  // port, origin, service-worker scope, and Chromium storage partition.
  const next=join(scratch,'next')
  await symlink(newRoot,next,'dir')
  await rename(next,pointer)
  assert.equal(hash(await (await fetch(preview.baseURL+'sw.js')).text()),hash(newWorker))
  await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();assertRegistration(registration);await registration.update();function assertRegistration(value){if(!value)throw new Error('Missing previous registration')}})
  const newCache='sign-language-planet-v5:'+newId+':/sign-language-planet/'
  // The old worker cannot answer shell-cache-status. Also require the exact
  // current cache identity; the unchanged script URL alone is insufficient.
  await page.waitForFunction(async name=>{
    if(!(await caches.keys()).includes(name))return false
    const controller=navigator.serviceWorker.controller
    if(!controller)return false
    return await new Promise(resolve=>{
      const channel=new MessageChannel()
      const timer=setTimeout(()=>{channel.port1.close();resolve(false)},1000)
      channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();resolve(data?.ok===true&&data.status?.complete===true)}
      controller.postMessage({type:'shell-cache-status'},[channel.port2])
    })
  },newCache,{timeout:120_000})
  await page.goto(preview.baseURL)
  await page.locator('main h1').waitFor()
  assert.equal(await page.locator('script[type="module"]').getAttribute('src'),newEntry)
  assert.equal(await readRecord(),before,'upgrade changed the synthetic learner record')
  const status=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const channel=new MessageChannel()
    const timer=setTimeout(()=>{channel.port1.close();reject(new Error('AI status timeout'))},10_000)
    channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();resolve(data)}
    navigator.serviceWorker.controller.postMessage({type:'ai-cache-status'},[channel.port2])
  }))
  assert.equal(status.ok,true)
  assert.equal(status.status.complete,true)
  assert.equal(status.status.missingBytes,0)
  await context.setOffline(true)
  const feedback=await sample()
  assert.equal(await readRecord(),before,'new offline official sample changed the synthetic learner record')
  await Promise.allSettled(pending)
  assert.deepEqual(networkAI,[],'upgrade attempted to redownload AI assets')
  console.log(JSON.stringify({phase:'new-offline',origin:preview.baseURL,workerHash:hash(newWorker),buildId:newId,verifiedCacheName:newCache,status,feedback,syntheticRecordUnchanged:true,networkAI}))
  await context.close()
  console.log('WARM MIGRATION PASS (one origin/context, synthetic learner, real offline example; not device quota, camera, or multi-build concurrency)')
} finally {
  await browser.close()
  if(preview)await preview.close()
  await rm(scratch,{recursive:true,force:true})
}
