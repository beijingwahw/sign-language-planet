import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { startPagesPreview } from './pagesPreview.mjs'
import { probePaddedPhotoAspect } from './browserAspectProbe.mjs'
import { verifyCameraFreeGoal } from './browserCameraFreeGoal.mjs'
import { verifyLessonContrast } from './browserLessonContrast.mjs'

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
  assert.equal(initialAI.length,0,'cold curriculum unexpectedly downloaded AI files')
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
  phase='offline-ai-not-downloaded'
  await page.getByRole('button',{name:'示例',exact:true}).click()
  await page.locator('.practice-error[role="alert"]').waitFor({timeout:60_000})
  await page.getByRole('link',{name:'不使用 AI，继续学习课程示范'}).click()
  await page.waitForURL('**/lesson/good')
  assert.deepEqual(await readRecord(),before,'failed AI example changed learner records')
  console.log(JSON.stringify({phase,nonAIRoute:true,learnerRecordUnchanged:true}))
  phase='explicit-ai-download'
  await context.setOffline(false)
  await page.goto(preview.baseURL)
  await page.getByRole('button',{name:'打开导航'}).click()
  await page.getByRole('button',{name:'离线学习：课程资源已就绪'}).click()
  await page.getByRole('button',{name:'下载离线 AI 资源'}).click()
  await page.getByText('AI 资源包已下载；实际运行仍取决于当前设备。',{exact:true}).waitFor({timeout:120_000})
  await Promise.allSettled(pending)
  const downloaded=requests.filter(r=>r.phase===phase&&r.url.includes('/ai/'))
  assert.equal(new Set(downloaded.map(r=>new URL(r.url).pathname)).size,7,'explicit preparation did not request all AI variants')
  console.log(JSON.stringify({phase,observedResponseBodyBytes:downloaded.reduce((n,r)=>n+(r.bytes??0),0),unknownSizes:downloaded.filter(r=>r.bytes===null).length,aiRequests:downloaded.map(r=>({url:new URL(r.url).pathname,bytes:r.bytes}))}))
  await page.getByRole('button',{name:'我知道了'}).click()
  phase='offline-ai-after-download'
  await context.setOffline(true)
  await page.goto(preview.baseURL+'practice?lesson=good')
  await page.getByRole('heading',{name:'看见动作，练得更自信'}).waitFor({timeout:30_000})
  await page.getByRole('button',{name:'示例',exact:true}).click()
  await page.waitForFunction(()=>document.querySelector('.coach-status')?.textContent==='已分析'&&document.querySelector('.coach-feedback')?.getAttribute('aria-busy')==='false',{},{timeout:60_000})
  assert.deepEqual(await readRecord(),before,'official example changed learner records')
  assert.equal(await page.locator('.coach-feedback').getAttribute('aria-live'),null)
  await page.waitForFunction(()=>Boolean(document.querySelector('.coach-announcement[role="status"]')?.textContent?.includes('手形匹配')))
  console.log(JSON.stringify({phase,feedback:await page.locator('.coach-feedback').innerText(),learnerRecordUnchanged:true,discreteStatusRegion:true}))
  phase='mobile-navigation-keyboard'
  await context.setOffline(false)
  await page.goto(preview.baseURL)
  await page.locator('main h1').waitFor()
  const focus=()=>page.evaluate(()=>{
    const element=document.activeElement
    const r=element?.getBoundingClientRect()
    return {tag:element?.tagName,label:element?.getAttribute('aria-label'),text:element?.textContent?.trim().slice(0,40),inSidebar:Boolean(element?.closest('#primary-navigation')),rect:r?{x:r.x,y:r.y,w:r.width,h:r.height}:null}
  })
  const geometry=await page.evaluate(()=>{
    const s=document.querySelector('#primary-navigation'),m=document.querySelector('.mobile-menu'),w=document.querySelector('.workspace'),b=document.querySelector('.mobile-bottom-nav')
    const mr=m.getBoundingClientRect()
    return {sidebarInert:s?.hasAttribute('inert'),sidebarVisibility:getComputedStyle(s).visibility,menuDisplay:getComputedStyle(m).display,menuVisible:getComputedStyle(m).visibility==='visible'&&mr.width>0&&mr.height>0&&mr.right>0&&mr.bottom>0&&mr.left<innerWidth&&mr.top<innerHeight,workspaceMargin:getComputedStyle(w).marginLeft,bottomDisplay:getComputedStyle(b).display}
  })
  // A flex item's computed outer display may be blockified from inline-flex to flex.
  assert.ok(['flex','inline-flex'].includes(geometry.menuDisplay),JSON.stringify(geometry))
  const {menuDisplay,...layoutGeometry}=geometry
  assert.deepEqual(layoutGeometry,{sidebarInert:true,sidebarVisibility:'hidden',menuVisible:true,workspaceMargin:'0px',bottomDisplay:'flex'})
  // Natural Tab traversal, rather than focusing the menu directly.
  await page.keyboard.press('Tab')
  const skip=await focus()
  assert.equal(skip.text,'跳至主要内容')
  await page.keyboard.press('Tab')
  const menu=await focus()
  assert.equal(menu.label,'打开导航')
  assert.equal(menu.inSidebar,false)
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>document.activeElement?.classList.contains('sidebar-close'))
  await page.keyboard.press('Shift+Tab')
  assert.equal((await focus()).inSidebar,true)
  await page.keyboard.press('Shift+Tab')
  assert.match((await focus()).text??'',/关于手语星球/)
  await page.keyboard.press('Tab')
  assert.match((await focus()).text??'',/手语星球/)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>document.activeElement?.classList.contains('mobile-menu')&&document.querySelector('#primary-navigation')?.hasAttribute('inert'))
  await page.keyboard.press('Tab')
  assert.equal((await focus()).inSidebar,false)
  // Exercise the exact desktop breakpoint while the drawer is open.
  await page.setViewportSize({width:959,height:720})
  await page.getByRole('button',{name:'打开导航'}).click()
  await page.waitForFunction(()=>document.activeElement?.classList.contains('sidebar-close'))
  await page.setViewportSize({width:961,height:720})
  await page.waitForFunction(()=>!document.querySelector('#primary-navigation')?.hasAttribute('inert')&&!document.querySelector('.workspace')?.hasAttribute('inert')&&!document.querySelector('#primary-navigation')?.classList.contains('is-open'))
  await page.setViewportSize({width:320,height:720})
  await page.waitForFunction(()=>document.querySelector('#primary-navigation')?.hasAttribute('inert')&&document.querySelector('.mobile-menu')?.getAttribute('aria-expanded')==='false')
  console.log(JSON.stringify({phase,geometry,skip,menu,focusWrap:true,escapeReturn:true,resizeClosed:true}))
  phase='page-title-and-skip-link'
  await page.goto(preview.baseURL)
  await page.waitForFunction(()=>document.title==='学习首页 · 手语星球')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'跳至主要内容')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>document.activeElement?.id==='main-content')
  await page.goto(preview.baseURL+'lesson/hello')
  await page.waitForFunction(()=>document.title==='你好 · 课程详情 · 手语星球')
  await page.goto(preview.baseURL+'practice?lesson=good')
  await page.waitForFunction(()=>document.title.includes('AI 练习室')&&!document.title.includes('课程详情'))
  const previousTitle=await page.title()
  await page.getByRole('combobox',{name:'选择练习课程'}).selectOption('thanks')
  await page.waitForFunction(previous=>document.title!==previous&&document.title.includes('谢谢'),previousTitle)
  console.log(JSON.stringify({phase,skipFocusedMain:true,routeTitlesDistinct:true}))
  phase='motion-pause-resume'
  for(const [lesson,selector] of [['hello','.demo-stage .hand-drawing'],['thanks','.demo-stage .thumb-bend-group']]){
    await page.goto(preview.baseURL+'lesson/'+lesson)
    await page.waitForFunction(sel=>document.querySelector(sel)?.getAnimations()[0]?.currentTime>100,selector)
    await page.getByRole('button',{name:'暂停示范'}).click()
    await page.waitForFunction(sel=>{const animation=document.querySelector(sel)?.getAnimations()[0];return animation?.playState==='paused'&&!animation.pending},selector)
    const paused=await page.locator(selector).evaluate(el=>({time:el.getAnimations()[0].currentTime,transform:getComputedStyle(el).transform}))
    await page.waitForTimeout(250)
    assert.deepEqual(await page.locator(selector).evaluate(el=>({time:el.getAnimations()[0].currentTime,transform:getComputedStyle(el).transform})),paused)
    await page.getByRole('button',{name:'播放示范'}).click()
    await page.waitForFunction(({sel,time})=>document.querySelector(sel)?.getAnimations()[0]?.currentTime>time+50,{sel:selector,time:paused.time})
  }
  console.log(JSON.stringify({phase,wavePaused:true,thumbBendPaused:true,resumedSameTimeline:true}))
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
  phase='group-attribution-other-tab'
  await page.goto(preview.baseURL+'practice?lesson=good')
  await page.getByRole('heading',{name:'看见动作，练得更自信'}).waitFor()
  const groupCount=page.locator('.practice-target-meta').getByText('0/3 次',{exact:true})
  assert.equal(await groupCount.count(),1)
  const other=await context.newPage()
  await other.goto(preview.baseURL+'progress')
  await other.locator('main h1').waitFor()
  await other.evaluate(()=>{
    const key='sign-language-planet.progress.v1'
    const current=JSON.parse(localStorage.getItem(key)??'{}')
    localStorage.setItem(key,JSON.stringify({...current,favorites:['good'],practices:[{id:'synthetic-other-tab',lessonId:'good',score:99,completedAt:new Date(Date.now()+2000).toISOString(),source:'camera'},...(current.practices??[])]}))
  })
  // Observe the same-tab provider reacting to the actual storage event via its
  // favorites badge, then ensure the external camera record was not counted.
  await page.waitForFunction(()=>document.querySelector('.nav-count')?.textContent==='1')
  assert.equal(await groupCount.count(),1,'external camera result was credited to this group')
  await other.close()
  console.log(JSON.stringify({phase,externalSyntheticRecordReceived:true,localGroupRepetitions:0}))
  phase='meaning-and-language-context'
  await page.goto(preview.baseURL+'practice?lesson=love')
  const practiceScope=page.getByRole('complementary',{name:'本课情境与适用范围'})
  await practiceScope.getByText('美式手语（ASL）的 ILY 手形',{exact:true}).waitFor()
  await practiceScope.getByText('理解本课示意情境与动作提示',{exact:true}).click()
  await practiceScope.getByText('向家人、朋友或关心的人表达爱意和支持时',{exact:false}).waitFor()
  // Changing the lesson must also change the provenance and collapse old context.
  await page.getByRole('combobox',{name:'选择练习课程'}).selectOption('thanks')
  await practiceScope.getByText('原课程标注中国手语；具体地区和社群待核验',{exact:true}).waitFor()
  assert.equal(await practiceScope.locator('details').getAttribute('open'),null)
  await page.goto(preview.baseURL+'lesson/love')
  await page.getByRole('button',{name:'我学会了，完成本课'}).click()
  await page.getByText('已完成本课，随时可以回来复习',{exact:true}).waitFor()
  await page.goto(preview.baseURL+'review')
  const reviewCard=page.locator('.review-lesson-card').filter({hasText:'美式手语（ASL）的 ILY 手形'})
  await reviewCard.getByRole('button',{name:'提前复习'}).click()
  const reviewDialog=page.getByRole('dialog')
  assert.equal(await reviewDialog.locator('.lesson-context-cue').count(),0,'recall exposed the answer context')
  await reviewDialog.getByRole('button',{name:'换个提示'}).click()
  await reviewDialog.getByText('情境提示 · 辅助回忆',{exact:true}).waitFor()
  await reviewDialog.getByRole('button',{name:'不加情境提示'}).click()
  assert.equal(await reviewDialog.locator('.review-cue-context').count(),0)
  await reviewDialog.getByRole('button',{name:'试过了，查看示范'}).click()
  await reviewDialog.getByRole('complementary',{name:'本课情境与适用范围'}).getByText('美式手语（ASL）的 ILY 手形',{exact:true}).waitFor()
  await reviewDialog.getByRole('button',{name:'关闭弹窗'}).click()
  console.log(JSON.stringify({phase,aslIdentity:true,unverifiedCSLIdentity:true,recallAnswerHidden:true}))
  assert.deepEqual(errors,[])
  phase='goal-and-backup-preview'
  await page.goto(preview.baseURL+'progress')
  const goal=page.locator('.goal-select-label select')
  await goal.selectOption('14')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}').weeklyGoal===14&&document.querySelector('.goal-select-label select')?.value==='14')
  assert.equal(await goal.inputValue(),'14')
  assert.equal(await page.getByRole('button',{name:'清除全部学习记录'}).isEnabled(),true)
  const [todayKey,futureKey]=await page.evaluate(()=>{
    const today=new Date()
    const future=new Date(today); future.setDate(future.getDate()+8)
    const localKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
    return [localKey(today),localKey(future)]
  })
  const fixture={app:'sign-language-planet',version:1,exportedAt:'2026-12-30T10:00:00Z',data:{completed:[],completedAt:{},favorites:[],practices:[],quizResults:{},reviews:{},notes:{},activityDates:[todayKey,todayKey,futureKey],lastLessonId:'hello',weeklyGoal:3}}
  await page.locator('input[aria-label="导入学习备份"]').setInputFiles({name:'synthetic-goal.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
  await page.getByText('每周目标：当前 14 次 → 备份 3 次',{exact:true}).waitFor()
  await page.getByRole('button',{name:'确认覆盖并恢复'}).click()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}').weeklyGoal===3&&document.querySelector('.goal-select-label select')?.value==='3')
  assert.equal(await goal.inputValue(),'3')
  await page.getByText('本周共 2 次',{exact:true}).waitFor()
  await page.getByText('有 1 次活动日期晚于今天，原日期仍保留，暂不计入当前足迹或目标。',{exact:true}).waitFor()
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')).activityDates),fixture.data.activityDates)
  await page.goto(preview.baseURL)
  await page.getByText('本周目标 2/3 次学习',{exact:false}).waitFor()
  console.log(JSON.stringify({phase,goalRestored:3,previousGoal:14,resetEligible:true,weekCount:2,futureDatePreserved:true}))
  phase='padded-photo-aspect-observation'
  // Real MediaPipe observation only: no assertion of geometry equivalence or
  // language accuracy. This disposable context contains synthetic data.
  try { console.log(JSON.stringify({phase,...await probePaddedPhotoAspect(page,preview.baseURL)})) }
  catch(error) { console.log(JSON.stringify({phase,comparable:false,error:String(error)})) }
  await context.close()
  phase='camera-free-daily-goal'
  console.log(JSON.stringify({phase,...await verifyCameraFreeGoal(browser,preview.baseURL)}))
  phase='lesson-instruction-contrast'
  console.log(JSON.stringify({phase,...await verifyLessonContrast(browser,preview.baseURL)}))
  console.log('BROWSER SMOKE PASS (synthetic sample, narrow keyboard and offline deep route; no physical camera or screen reader)')
} catch(error) {
  console.error('BROWSER SMOKE FAILED in '+phase,error)
  process.exitCode=1
} finally {
  await browser.close()
  if(preview) await preview.close()
}
