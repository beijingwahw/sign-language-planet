import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8')
function declaration(selector:string,name:string) {
  const start=css.indexOf(selector+' {')
  assert.ok(start>=0,selector)
  const rule=css.slice(start).split('}')[0]
  const value=rule.match(new RegExp('(?:^|[;{])\\s*'+name+':\\s*([^;]+);'))?.[1]
  assert.ok(value,selector+' '+name)
  return value
}
function luminance(hex:string){
  assert.match(hex,/^#[0-9a-f]{6}$/i)
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
    .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]
}
function ratio(fg:string,bg:string){
  const [a,b]=[luminance(fg),luminance(bg)]
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
}
test('the essential lesson instructions and description meet 4.5:1 against their declared opaque backgrounds',()=>{
  const step=declaration('.demo-step-description > p','color')
  const description=declaration('.lesson-description','color')
  assert.equal(step,'#52665a')
  assert.equal(description,'#52665a')
  assert.equal(declaration('.lesson-demo','background'),'var(--theme-bg)')
  assert.equal(declaration('.lesson-info-panel','background'),'#fff')
  for(const theme of ['mint','peach','lavender','sunny']){
    const background=declaration('.theme-'+theme,'--theme-bg')
    assert.ok(ratio(step,background)>=4.5,theme+' step text')
  }
  assert.ok(ratio(description,'#ffffff')>=4.5)
  const high=css.match(/html\[data-contrast='high'\] \.app-shell :where\(([^}]+?)\)\s*\{\s*color:\s*(#[0-9a-f]{6});/i)
  assert.ok(high)
  assert.ok(high[1].includes('.lesson-description')&&high[1].includes('.demo-step-description > p'))
  assert.equal(high[2],'#36533d')
})
