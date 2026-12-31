import assert from 'node:assert/strict'
import test from 'node:test'
import { describeCoachAnnouncement } from '../src/lib/coachAnnouncement.ts'
import type { CoachFeedback, ShapeEvaluation } from '../src/types/coach.ts'

const evaluation: ShapeEvaluation = { score:90,matched:true,fingers:{thumb:true,index:true,middle:true,ring:true,pinky:true},mismatches:[],framing:'good',tips:[],landmarks:[] }
const feedback: CoachFeedback = { source:'camera',observation:'observable',status:'hold',title:'手形正确，保持稳定',detail:'保持当前手形，稳定进度 1/14',score:90,progress:0.1,matched:true,motionComplete:true,landmarks:[],width:320,height:320,evaluation }
const announce=(frame:CoachFeedback|null,status:'pending'|'saved'|'session'|null=null,photo=false)=>describeCoachAnnouncement(frame,'准备好','先看示范',status,photo)

test('live camera announcements omit per-frame scores and hold counters but preserve meaningful instructions', () => {
  const holding = announce(feedback)
  assert.equal(holding.immediate,false)
  assert.deepEqual(announce({...feedback,detail:'保持当前手形，稳定进度 9/14',progress:0.9,score:97}),holding)
  const adjust={...feedback,status:'adjust' as const,title:'接近目标，再精准一点',detail:'当前匹配 83 分，本次目标 85 分'}
  assert.deepEqual(announce({...adjust,detail:'当前匹配 84 分，本次目标 85 分'}),announce(adjust))
  const mismatch=announce({...adjust,evaluation:{...evaluation,matched:false},detail:'请伸展食指'})
  assert.match(mismatch.text,/请伸展食指/)
  const unobservable=announce({...adjust,observation:'too-distant',evaluation:null,detail:'让手靠近一点',score:null})
  assert.match(unobservable.text,/让手靠近一点/)
  assert.doesNotMatch(unobservable.text,/分/)
})

test('success and one-shot results announce immediately and distinguish saved from unconfirmed', () => {
  const success={...feedback,status:'success' as const,title:'练习成功',detail:'手形稳定'}
  assert.equal(announce(success,'pending').immediate,true)
  assert.match(announce(success,'pending').text,/正在记录/)
  assert.match(announce(success,'saved').text,/已保存/)
  assert.match(announce(success,'session').text,/尚未确认/)
  assert.deepEqual(announce({...success,score:99},'saved'),announce(success,'saved'))
  const sample={...success,source:'sample' as const,detail:'当前照片手形匹配'}
  assert.doesNotMatch(announce(sample,null,false).text,/正在记录|已保存/)
  assert.match(announce(sample,'saved',true).text,/照片匹配结果已保存/)
  assert.equal(announce(null).immediate,true)
})
