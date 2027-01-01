import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PAGES_BASE, startPagesPreview } from './pagesPreview.mjs'

const root=resolve('dist')
const worker=await readFile(resolve(root,'sw.js'),'utf8')
const assets=JSON.parse(worker.match(/const AI_ASSETS = (\[.*\])/)[1])
assert.equal(assets.length,7)
const model=PAGES_BASE+assets[0].path,last=PAGES_BASE+assets.at(-1).path
assert.ok(model.endsWith('.task')&&last.endsWith('.wasm'))
const require=createRequire(import.meta.url)
let browser,preview
try{
  const {chromium}=require('playwright')
  browser=await chromium.launch({headless:true,channel:process.env.SLP_BROWSER_CHANNEL==='chrome'?'chrome':undefined})
}catch(error){
  console.error('AI INTEGRITY BROWSER UNVERIFIED:',error.message)
  process.exit(2)
}
try{
  let wrong='model'
  const requests=[]
  const aiPaths=new Set(assets.map(asset=>PAGES_BASE+asset.path))
  preview=await startPagesPreview(root,{assetFixture:path=>{
    if(aiPaths.has(path))requests.push(path)
    if(wrong==='model'&&path===model)return {type:'text/html',body:'<html>synthetic maintenance body</html>'}
    if(wrong==='last'&&path===last)return {type:'application/wasm',body:Buffer.alloc(assets.at(-1).bytes,65)}
    return undefined
  }})
  const ctx=await browser.newContext({viewport:{width:320,height:720},serviceWorkers:'allow'})
  const page=await ctx.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const aiStatus=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
    const channel=new MessageChannel()
    const timer=setTimeout(()=>{channel.port1.close();reject(new Error('AI status timeout'))},10_000)
    channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();resolve(data)}
    navigator.serviceWorker.controller.postMessage({type:'ai-cache-status'},[channel.port2])
  }))
  const record=()=>page.evaluate(()=>localStorage.getItem('sign-language-planet.progress.v1'))
  const openAI=async()=>{
    await page.getByRole('button',{name:'打开导航'}).click()
    await page.getByRole('button',{name:'离线学习：课程资源已就绪'}).click()
    return page.getByRole('button',{name:'下载离线 AI 资源'})
  }
  await page.goto(preview.baseURL)
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:120_000})
  await page.getByRole('button',{name:'先自己看看',exact:true}).click()
  await page.locator('dialog.guide-modal').waitFor({state:'hidden'})
  await page.goto(preview.baseURL+'lesson/hello')
  await page.getByRole('button',{name:'我学会了，完成本课'}).click()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}').completed?.includes('hello'))
  const before=await record()
  // A genuine controlled browser fetch: HTTP 200 from the runner fixture must
  // not be delivered to an inference client when its bytes are wrong.
  const denied=await page.evaluate(async path=>{
    try{const response=await fetch(path);await response.arrayBuffer();return !response.ok}catch{return true}
  },model)
  assert.equal(denied,true)
  assert.deepEqual(requests,[model])
  const empty=await aiStatus()
  assert.equal(empty.ok,true)
  assert.equal(empty.status.complete,false)
  assert.equal(empty.status.missingBytes,assets.reduce((sum,asset)=>sum+asset.bytes,0))
  console.log(JSON.stringify({phase:'on-demand-wrong-http-200',browserVersion:browser.version(),denied:true,ready:false}))
  // Correct first six assets; last has the precise expected length but
  // incorrect bytes. Actual user download action must not say complete.
  wrong='last'
  await page.goto(preview.baseURL)
  const failing=await openAI()
  await failing.click()
  await page.getByText('下载未完成，可联网重试；课程离线功能不受影响。',{exact:true}).waitFor({timeout:120_000})
  const partial=await aiStatus()
  assert.equal(partial.ok,true)
  assert.equal(partial.status.complete,false)
  assert.equal(partial.status.missingBytes,assets.at(-1).bytes)
  assert.equal(await record(),before)
  console.log(JSON.stringify({phase:'explicit-wrong-same-length',ready:false,missingBytes:partial.status.missingBytes,recordUnchanged:true}))
  await page.getByRole('button',{name:'我知道了'}).click()
  await ctx.setOffline(true)
  await page.goto(preview.baseURL+'review')
  await page.getByRole('heading',{name:'温故，才能知新'}).waitFor()
  assert.equal(await record(),before)
  await ctx.setOffline(false)
  wrong=null
  const start=requests.length
  await page.goto(preview.baseURL)
  const retry=await openAI()
  await retry.click()
  await page.getByText('AI 资源包已下载；实际运行仍取决于当前设备。',{exact:true}).waitFor({timeout:120_000})
  assert.equal((await aiStatus()).status.complete,true)
  assert.deepEqual(requests.slice(start),[last])
  await page.getByRole('button',{name:'我知道了'}).click()
  await ctx.setOffline(true)
  await page.goto(preview.baseURL+'practice?lesson=good')
  await page.getByRole('button',{name:'示例',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.coach-status')?.textContent==='已分析'&&document.querySelector('.coach-feedback')?.getAttribute('aria-busy')==='false',{},{timeout:60_000})
  await page.locator('.finger-feedback').waitFor()
  assert.match(await page.locator('.coach-feedback').innerText(),/手形匹配/)
  assert.equal(await record(),before)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({phase:'recovered-offline-sample',onlyRetried:requests.slice(start),feedback:await page.locator('.coach-feedback').innerText(),recordUnchanged:true,pageErrors:0}))
  await ctx.close()
  console.log('AI INTEGRITY BROWSER PASS (synthetic origin failures, not observed production outages or device quota)')
}catch(error){
  console.error('AI INTEGRITY BROWSER FAILED',error)
  process.exitCode=1
}finally{
  await browser.close()
  if(preview)await preview.close()
}
