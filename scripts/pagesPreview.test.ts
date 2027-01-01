import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, mkdir, writeFile, rename, symlink, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PAGES_BASE, resolvePagesRequest, startPagesPreview } from './pagesPreview.mjs'

test('Pages-like artifact preview separates navigation fallback from missing static files and other scopes', async()=>{
  const dir=await mkdtemp(join(tmpdir(),'slp-pages-fixture-'))
  try {
    await mkdir(join(dir,'assets'))
    await mkdir(join(dir,'ai'))
    await writeFile(join(dir,'index.html'),'<html>shell</html>')
    await writeFile(join(dir,'assets','app.js'),'export {}')
    await writeFile(join(dir,'ai','test.wasm'),new Uint8Array([0,97,115,109]))
    assert.equal((await resolvePagesRequest(dir,PAGES_BASE)).type,'text/html; charset=utf-8')
    assert.equal((await resolvePagesRequest(dir,PAGES_BASE+'assets/app.js')).type,'text/javascript; charset=utf-8')
    assert.equal((await resolvePagesRequest(dir,PAGES_BASE+'ai/test.wasm')).type,'application/wasm')
    const deep=await resolvePagesRequest(dir,PAGES_BASE+'practice?lesson=hello','text/html')
    assert.equal(deep.status,404)
    assert.equal(deep.file,join(dir,'index.html'))
    assert.equal((await resolvePagesRequest(dir,PAGES_BASE+'assets/missing.js','text/html')).file,undefined)
    assert.equal((await resolvePagesRequest(dir,PAGES_BASE+'ai/missing','text/html')).file,undefined)
    assert.equal((await resolvePagesRequest(dir,'/other/','text/html')).status,404)
    assert.equal((await resolvePagesRequest(dir,PAGES_BASE+'%2e%2e%2fetc','text/html')).file,undefined)
  } finally {await rm(dir,{recursive:true,force:true})}
})

test('warm artifact preview switches served worker bytes on one fixed origin without process restart',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'slp-pages-switch-'))
  let preview
  try {
    for(const version of ['old','new']){
      await mkdir(join(dir,version))
      await writeFile(join(dir,version,'sw.js'),version)
    }
    await symlink(join(dir,'old'),join(dir,'current'),'dir')
    preview=await startPagesPreview(join(dir,'current'))
    assert.equal(await (await fetch(preview.baseURL+'sw.js')).text(),'old')
    await symlink(join(dir,'new'),join(dir,'next'),'dir')
    await rename(join(dir,'next'),join(dir,'current'))
    assert.equal(await (await fetch(preview.baseURL+'sw.js')).text(),'new')
  } finally {
    if(preview)await preview.close()
    await rm(dir,{recursive:true,force:true})
  }
})


test('negative asset fixture is isolated to the chosen loopback URL and restores on retry',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'slp-pages-negative-'))
  let preview
  try{
    await mkdir(join(dir,'ai'))
    await writeFile(join(dir,'ai','model.task'),'correct')
    await writeFile(join(dir,'index.html'),'<html>course</html>')
    let corrupt=true
    preview=await startPagesPreview(dir,{assetFixture:path=>corrupt&&path===PAGES_BASE+'ai/model.task'?{type:'text/html',body:'<html>wrong</html>'}:undefined})
    const wrong=await fetch(preview.baseURL+'ai/model.task')
    assert.equal(wrong.status,200)
    assert.equal(wrong.headers.get('content-type'),'text/html')
    assert.equal(await wrong.text(),'<html>wrong</html>')
    assert.equal(await (await fetch(preview.baseURL)).text(),'<html>course</html>')
    corrupt=false
    assert.equal(await (await fetch(preview.baseURL+'ai/model.task')).text(),'correct')
  }finally{
    if(preview)await preview.close()
    await rm(dir,{recursive:true,force:true})
  }
})
