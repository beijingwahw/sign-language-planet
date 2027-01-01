import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluateHandShape, getThumbExtension } from '../src/lib/handAnalysis.ts'
import type { HandPoint } from '../src/types/coach.ts'

type PixelPoint = readonly [number,number,number]
const base: PixelPoint[]=[
  [0,0,0],[-20,15,0],[-40,30,0],[-63,49,0],[-82,60,0],
  [0,55,0],[20,85,0],[0,115,0],[20,145,0],
  [25,60,0],[26,95,0],[27,130,0],[28,165,0],
  [49,55,0],[52,82,0],[55,106,0],[58,132,0],
  [69,40,0],[73,62,0],[77,82,0],[81,100,0],
]
const pack=(points:PixelPoint[],width:number,height:number):HandPoint[]=>points.map(([x,y,z])=>({x:.5+x/width,y:.5-y/height,z:z/width}))
// Experimental width-axis geometry. MediaPipe defines x/y relative to source
// width/height and z approximately in x-axis units. Only compare finger
// findings, not framing, scores or language correctness in this fixture.
const widthAxis=(points:HandPoint[],width:number,height:number)=>points.map(p=>({x:p.x,y:p.y*(height/width),z:p.z}))
const target={shape:'open' as const}

test('identical synthetic pixel geometry crosses the published raw finger threshold when source aspect changes',()=>{
  const landscape=pack(base,1280,720),portrait=pack(base,720,1280)
  assert.equal(evaluateHandShape(landscape,target).fingers.index,true)
  assert.equal(evaluateHandShape(portrait,target).fingers.index,false)
  const square=pack(base,960,960)
  assert.deepEqual(widthAxis(square,960,960),square)
  const normalized=[landscape,portrait,square].map((p,i)=>widthAxis(p,[1280,720,960][i],[720,1280,960][i]))
  assert.deepEqual(evaluateHandShape(normalized[0],target).fingers,evaluateHandShape(normalized[1],target).fingers)
  assert.deepEqual(evaluateHandShape(normalized[0],target).fingers,evaluateHandShape(normalized[2],target).fingers)
  assert.deepEqual(landscape,pack(base,1280,720),'experimental geometry changed original overlay input')
})

test('width-axis candidate preserves finger decisions for several synthetic bends and depth variation',()=>{
  for(const bent of [false,true]){
    const pose=base.map(([x,y,z],index):PixelPoint=>[x,y,index===0?0:z+((index%4)-1)*4])
    if(bent) {
      pose[7]=[10,72,8];pose[8]=[-5,57,15]
      pose[3]=[-33,25,4];pose[4]=[-20,15,9]
    }
    const portrait=widthAxis(pack(pose,720,1280),720,1280)
    const landscape=widthAxis(pack(pose,1280,720),1280,720)
    assert.deepEqual(evaluateHandShape(portrait,target).fingers,evaluateHandShape(landscape,target).fingers)
    assert.ok(Math.abs(getThumbExtension(portrait)-getThumbExtension(landscape))<1e-9)
  }
})
