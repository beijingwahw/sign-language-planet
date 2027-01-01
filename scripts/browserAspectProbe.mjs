// Exploratory observation, not an acceptance assertion. Use a repository
// sample, constant pixel geometry and centered padding; no personal media.
export async function probePaddedPhotoAspect(page, baseURL) {
  const results=[]
  for(const [width,height] of [[1280,720],[720,1280]]){
    await page.goto(baseURL+'practice?lesson=good')
    await page.getByRole('heading',{name:'看见动作，练得更自信'}).waitFor()
    const data=await page.evaluate(async({width,height,baseURL})=>{
      const image=new Image()
      image.src=baseURL+'examples/thumbs-up.jpg'
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=width
      canvas.height=height
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#fff'
      ctx.fillRect(0,0,width,height)
      // 420x420 source drawn without scaling, clipping or rotation.
      ctx.drawImage(image,(width-image.naturalWidth)/2,(height-image.naturalHeight)/2)
      return {url:canvas.toDataURL('image/png'),source:[image.naturalWidth,image.naturalHeight]}
    },{width,height,baseURL})
    await page.locator('input[aria-label="选择本地练习照片"]').setInputFiles({
      name:'synthetic-'+width+'x'+height+'.png',mimeType:'image/png',buffer:Buffer.from(data.url.split(',')[1],'base64'),
    })
    await page.waitForFunction(()=>document.querySelector('.coach-feedback')?.getAttribute('aria-busy')==='false'&&
      (document.querySelector('.coach-status')?.textContent==='已分析'||document.querySelector('.practice-error[role="alert"]')),{},{timeout:60_000})
    const observation=await page.locator('.coach-feedback').innerText()
    const fingers=await page.locator('.finger-feedback span[aria-label]').evaluateAll(elements=>elements.map(el=>el.getAttribute('aria-label')))
    results.push({width,height,source:data.source,observation,fingers})
  }
  return {results,comparable:results.every(result=>result.fingers.length===5),
    sameFingerDecisions:results.every(result=>result.fingers.length===5)?JSON.stringify(results[0].fingers)===JSON.stringify(results[1].fingers):null}
}
