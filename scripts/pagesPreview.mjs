import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'

export const PAGES_BASE = '/sign-language-planet/'
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.task':'application/octet-stream' }

// Serve a built artifact, not the Vite development router; missing assets must
// remain errors while navigations receive the same 404 SPA shell as Pages.
export async function resolvePagesRequest(root, rawUrl, accept = '') {
  const url=new URL(rawUrl,'http://127.0.0.1')
  if(url.pathname===PAGES_BASE.slice(0,-1)) return {status:301,location:PAGES_BASE}
  if(!url.pathname.startsWith(PAGES_BASE)) return {status:404}
  let relative
  try { relative=decodeURIComponent(url.pathname.slice(PAGES_BASE.length)) } catch { return {status:400} }
  if(relative.includes('\\') || relative.includes('\0')) return {status:400}
  const base=resolve(root)
  const file=resolve(base,relative || 'index.html')
  if(!file.startsWith(base+sep)) return {status:404}
  const regular=await stat(file).then(s=>s.isFile(),()=>false)
  if(regular) return {status:200,file,type:mime[extname(file)] ?? 'application/octet-stream'}
  if(!extname(relative) && accept.includes('text/html') && !relative.startsWith('assets/') && !relative.startsWith('ai/')) {
    return {status:404,file:resolve(base,'index.html'),type:mime['.html']}
  }
  return {status:404}
}

export async function startPagesPreview(root, options = {}) {
  const server=createServer(async(req,res)=>{
    try {
      if(req.method!=='GET' && req.method!=='HEAD') {res.writeHead(405).end();return}
      // Optional runner-local fixture, never used by normal or deployed pages.
      const fixture=options.assetFixture?.(new URL(req.url??'/', 'http://127.0.0.1').pathname)
      if(fixture){
        res.writeHead(200,{'Content-Type':fixture.type,'Content-Length':Buffer.byteLength(fixture.body),'Cache-Control':'no-cache'})
        res.end(req.method==='HEAD'?undefined:fixture.body)
        return
      }
      const result=await resolvePagesRequest(root,req.url ?? '/',req.headers.accept ?? '')
      if(result.location) {res.writeHead(result.status,{Location:result.location}).end();return}
      if(!result.file) {res.writeHead(result.status,{'Content-Type':'text/plain'}).end('Not found');return}
      const bytes=await readFile(result.file)
      res.writeHead(result.status,{'Content-Type':result.type,'Content-Length':bytes.byteLength,'Cache-Control':'no-cache'})
      res.end(req.method==='HEAD'?undefined:bytes)
    } catch {
      res.writeHead(500).end('Preview error')
    }
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  const address=server.address()
  if(!address || typeof address==='string') throw new Error('Preview did not open a TCP port')
  return {baseURL:`http://127.0.0.1:${address.port}${PAGES_BASE}`,close:()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))}
}
