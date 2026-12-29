import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../src/index.css', import.meta.url),'utf8')
function declaration(selector:string, name:string):string {
  const rule=css.slice(css.indexOf(selector+' {')).split('}')[0]
  const value=rule.match(new RegExp('(?:^|[;{])\\s*'+name+':\\s*([^;]+);'))?.[1]
  assert.ok(value,selector+' '+name)
  return value
}
function rgb(hex:string):number[] {
  assert.match(hex,/^#[0-9a-f]{6}$/i)
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
}
function background(value:string, parent:number[]):number[] {
  if(value.startsWith('#')) return rgb(value)
  const parts=value.match(/rgba\(([^)]+)\)/)?.[1].split(',').map(Number)
  assert.equal(parts?.length,4)
  return parts!.slice(0,3).map((c,i)=>c*parts![3]+parent[i]*(1-parts![3]))
}
function luminance(c:number[]):number {
  const values=c.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  return values[0]*.2126+values[1]*.7152+values[2]*.0722
}
test('review status colors meet normal-text contrast against all declared pastel theme backgrounds', () => {
  const themes=['mint','peach','lavender','sunny'].map(t=>rgb(declaration('.theme-'+t,'--theme-bg')))
  for(const selector of ['.review-section-count','.review-due-badge','.review-due-badge.is-due','.review-today-done']) {
    const fg=luminance(rgb(declaration(selector,'color')))
    for(const theme of themes) {
      const bg=luminance(background(declaration(selector,'background'),theme))
      const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)
      assert.ok(ratio>=4.5,selector+' ratio '+ratio)
    }
  }
})
