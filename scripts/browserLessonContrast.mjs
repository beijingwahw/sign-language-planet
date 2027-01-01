import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

// A scoped computed-color check, not a whole-site accessibility audit.
export async function verifyLessonContrast(browser,baseURL) {
  const context=await browser.newContext({viewport:{width:320,height:720},serviceWorkers:'allow'})
  try{
    const page=await context.newPage()
    await page.goto(baseURL)
    await page.getByRole('button',{name:'先自己看看',exact:true}).click()
    await page.locator('dialog.guide-modal').waitFor({state:'hidden'})
    const measure=selector=>page.locator(selector).evaluate(el=>{
      const rgb=value=>{
        const parts=value.match(/^rgba?\(([^)]+)\)$/)?.[1].split(',').map(part=>Number(part.trim()))
        if(!parts||(parts.length!==3&&parts.length!==4)||parts.some(x=>!Number.isFinite(x)))throw new Error('Unsupported computed color: '+value)
        return [parts[0],parts[1],parts[2],parts[3]??1]
      }
      const lum=c=>c.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
        .reduce((total,value,index)=>total+value*[.2126,.7152,.0722][index],0)
      const foreground=getComputedStyle(el).color
      const fg=rgb(foreground)
      if(fg[3]!==1)throw new Error('Text is not opaque')
      let background,backgroundNode
      for(let node=el;node;node=node.parentElement){
        const style=getComputedStyle(node)
        if(style.backgroundImage!=='none'||Number(style.opacity)!==1)throw new Error('Non-flat or translucent element background')
        const color=rgb(style.backgroundColor)
        if(color[3]===1){background=style.backgroundColor;backgroundNode=node.className;break}
        if(color[3]!==0)throw new Error('Unexpected translucent background')
      }
      if(!background)throw new Error('No opaque background found')
      const a=lum(fg),b=lum(rgb(background))
      return {foreground,background,backgroundNode,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
    })
    const results=[]
    for(const width of [320,1280]){
      await page.setViewportSize({width,height:width===320?720:900})
      for(const [theme,lesson] of [['mint','hello'],['peach','good'],['lavender','palm'],['sunny','fist']]){
        await page.goto(baseURL+'lesson/'+lesson)
        await page.waitForFunction(()=>document.documentElement.dataset.contrast==='standard')
        await page.locator('.demo-step-description > p').waitFor()
        await page.locator('.lesson-description').waitFor()
        const step=await measure('.demo-step-description > p')
        const description=await measure('.lesson-description')
        assert.equal(step.foreground,'rgb(82, 102, 90)')
        assert.equal(description.foreground,'rgb(82, 102, 90)')
        assert.match(step.backgroundNode,new RegExp('theme-'+theme))
        assert.match(description.backgroundNode,/lesson-info-panel/)
        assert.ok(step.ratio>=4.5&&description.ratio>=4.5,JSON.stringify({width,theme,step,description}))
        results.push({width,theme,step,description})
        // Optional synthetic screenshot for manual visual review; no learner data.
        if(width===320&&theme==='mint'&&process.env.SLP_CONTRAST_SCREENSHOT_DIR){
          await mkdir(process.env.SLP_CONTRAST_SCREENSHOT_DIR,{recursive:true})
          await page.screenshot({path:join(process.env.SLP_CONTRAST_SCREENSHOT_DIR,'lesson-contrast-mint-320.png'),fullPage:true,animations:'disabled'})
        }
      }
    }
    await page.getByRole('button',{name:'学习偏好与可访问性'}).click()
    await page.getByRole('switch',{name:'增强对比度'}).click()
    await page.getByRole('button',{name:'完成设置'}).click()
    await page.waitForFunction(()=>document.documentElement.dataset.contrast==='high')
    const highStep=await measure('.demo-step-description > p')
    const highDescription=await measure('.lesson-description')
    assert.equal(highStep.foreground,'rgb(54, 83, 61)')
    assert.equal(highDescription.foreground,'rgb(54, 83, 61)')
    assert.ok(highStep.ratio>=4.5&&highDescription.ratio>=4.5)
    return {results,highContrast:{step:highStep,description:highDescription},scope:'instructional paragraphs only'}
  } finally {await context.close()}
}
