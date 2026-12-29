import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { startPagesPreview } from './pagesPreview.mjs'

const require=createRequire(import.meta.url)
const root=resolve('dist')
await readFile(resolve(root,'index.html'))
let chromium
try { ({chromium}=require('playwright')) } catch {
  console.error('BROWSER UNVERIFIED: optional Playwright package is not installed. See docs/research-and-evidence.md.')
  process.exit(2)
}

let browser
try {
  const channel=process.env.SLP_BROWSER_CHANNEL==='chrome'?'chrome':undefined
  browser=await chromium.launch({headless:true,channel})
  console.log(JSON.stringify({browserVersion:browser.version(),channel:channel??'bundled-chromium'}))
} catch(error) {
  console.error('BROWSER UNVERIFIED: Chromium did not start:',error.message)
  process.exit(2)
}
let preview
const started=Date.now()
const requests=[]
const pending=[]
const errors=[]
let phase='cold-shell'
try {
  preview=await startPagesPreview(root)
  const context=await browser.newContext({viewport:{width:320,height:720},serviceWorkers:'allow'})
  context.on('requestfinished',request=>{
    const entry={phase,url:request.url(),bytes:null}
    requests.push(entry)
    pending.push(request.sizes().then(s=>{entry.bytes=s.responseBodySize}).catch(()=>{}))
  })
  const page=await context.newPage()
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error') console.error('browser console:',message.text())})
  await page.goto(preview.baseURL)
  await page.locator('main h1').waitFor()
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:120_000})
  await Promise.allSettled(pending)
  const initial=requests.filter(r=>r.phase==='cold-shell')
  const initialAI=initial.filter(r=>r.url.includes('/ai/'))
  console.log(JSON.stringify({phase:'cold-shell',controllerMilliseconds:Date.now()-started,observedResponseBodyBytes:initial.reduce((n,r)=>n+(r.bytes??0),0),unknownSizes:initial.filter(r=>r.bytes===null).length,aiRequests:initialAI.map(r=>({url:new URL(r.url).pathname,bytes:r.bytes}))}))
  phase='first-visit-onboarding'
  // Exercise the public dismissal action rather than bypassing the dialog or
  // pre-seeding storage. Its persistent dismissal is part of the cold journey.
  await page.getByRole('button',{name:'先自己看看',exact:true}).click()
  await page.locator('dialog.guide-modal').waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>localStorage.getItem('sign-language-planet.onboarding.done')),'1')
  console.log(JSON.stringify({phase,dismissed:true}))
  phase='first-offline-practice'
  await context.setOffline(true)
  await page.goto(preview.baseURL+'practice?lesson=good')
  await page.getByRole('heading',{name:'看见动作，练得更自信'}).waitFor({timeout:30_000})
  console.log(JSON.stringify({phase,routeMounted:true,controller:await page.evaluate(()=>Boolean(navigator.serviceWorker.controller))}))
  const readRecord=()=>page.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}')
    return {practices:data.practices??[],completed:data.completed??[],reviews:data.reviews??{}}
  })
  const before=await readRecord()
  await page.getByRole('button',{name:'示例',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.coach-status')?.textContent==='已分析'&&document.querySelector('.coach-feedback')?.getAttribute('aria-busy')==='false',{},{timeout:60_000})
  assert.deepEqual(await readRecord(),before,'official example changed learner records')
  console.log(JSON.stringify({phase,feedback:await page.locator('.coach-feedback').innerText(),learnerRecordUnchanged:true}))
  phase='online-narrow-keyboard'
  await context.setOffline(false)
  await page.goto(preview.baseURL+'lesson/hello')
  await page.getByRole('button',{name:'试试分步回忆'}).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('heading',{name:'试着想起这一步'}).waitFor()
  await page.waitForFunction(()=>document.activeElement?.textContent==='试着想起这一步')
  const width=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}))
  assert.ok(width.scroll<=width.viewport+1,JSON.stringify(width))
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'揭示这一步')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>document.querySelector('.step-recall-panel h3')===document.activeElement)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({phase,width,recallFocus:true,pageErrors:errors.length}))
  await context.close()
  console.log('BROWSER SMOKE PASS (synthetic sample, narrow keyboard and offline deep route; no physical camera or screen reader)')
} catch(error) {
  console.error('BROWSER SMOKE FAILED in '+phase,error)
  process.exitCode=1
} finally {
  await browser.close()
  if(preview) await preview.close()
}
