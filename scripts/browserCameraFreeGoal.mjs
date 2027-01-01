import assert from 'node:assert/strict'

// Fresh browser context: no AI download, no grants, no personal data.
export async function verifyCameraFreeGoal(browser,baseURL) {
  const context=await browser.newContext({viewport:{width:320,height:720},serviceWorkers:'allow',timezoneId:'Asia/Shanghai'})
  try{
    const requests=[]
    const errors=[]
    context.on('request',request=>{if(request.url().includes('/ai/'))requests.push(request.url())})
    const page=await context.newPage()
    page.on('pageerror',error=>errors.push(error.message))
    await page.clock.setFixedTime(new Date('2027-01-01T04:00:00Z'))
    await page.goto(baseURL)
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:120_000})
    await page.getByRole('button',{name:'先自己看看',exact:true}).click()
    await page.locator('dialog.guide-modal').waitFor({state:'hidden'})
    const goal=()=>page.locator('.daily-goal-card .progress-ring strong')
    assert.equal(await goal().textContent(),'0/1')
    assert.equal(await page.locator('.daily-task-list a[href="/sign-language-planet/review"]').count(),0)
    await context.setOffline(true)
    await page.goto(baseURL+'lesson/hello')
    await page.getByRole('button',{name:'我学会了，完成本课'}).click()
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}').completed?.includes('hello'))
    await page.goto(baseURL)
    await page.waitForFunction(()=>document.querySelector('.daily-goal-card .progress-ring strong')?.textContent==='1/1')
    // Jump the test calendar, not the service-worker clock. Reopen the app so
    // the same local-date snapshot drives both review and daily goal.
    await page.clock.setFixedTime(new Date('2027-01-02T04:00:00Z'))
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('.daily-goal-card .progress-ring strong')?.textContent==='0/1')
    await page.goto(baseURL+'review')
    await page.getByRole('button',{name:'开始复习',exact:true}).click()
    const dialog=page.getByRole('dialog')
    await dialog.getByRole('button',{name:'试过了，查看示范'}).click()
    const drawing='.review-session-hand .hand-drawing'
    await page.waitForFunction(sel=>document.querySelector(sel)?.getAnimations()[0]?.currentTime>100,drawing)
    await dialog.getByRole('button',{name:'暂停复习示范'}).click()
    await page.waitForFunction(sel=>{const animation=document.querySelector(sel)?.getAnimations()[0];return animation?.playState==='paused'&&!animation.pending},drawing)
    const paused=await page.locator(drawing).evaluate(el=>el.getAnimations()[0].currentTime)
    await page.waitForTimeout(250)
    assert.equal(await page.locator(drawing).evaluate(el=>el.getAnimations()[0].currentTime),paused)
    await dialog.getByRole('button',{name:'继续复习示范'}).click()
    await dialog.getByRole('button',{name:'还需巩固'}).click()
    await page.waitForFunction(()=>Boolean(JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')??'{}').reviews?.hello?.lastReviewedAt))
    await page.waitForFunction(()=>document.activeElement?.classList.contains('review-confirmation'))
    await page.getByRole('button',{name:'知道了',exact:true}).click()
    await page.waitForFunction(()=>document.activeElement?.tagName==='H1')
    await page.goto(baseURL)
    await page.waitForFunction(()=>document.querySelector('.daily-goal-card .progress-ring strong')?.textContent==='1/1')
    const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('sign-language-planet.progress.v1')))
    assert.equal(data.practices.length,0)
    assert.deepEqual(requests,[])
    assert.deepEqual(errors,[])
    return {courseOnly:true,nextDayReviewOnly:true,reviewPause:true,reviewReceiptFocus:true,personalAIRecords:0,aiRequests:0,pageErrors:0}
  }finally{await context.close()}
}
