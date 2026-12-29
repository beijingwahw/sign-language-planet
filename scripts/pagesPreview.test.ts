import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PAGES_BASE, resolvePagesRequest } from './pagesPreview.mjs'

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
