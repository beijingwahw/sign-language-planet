import assert from 'node:assert/strict'
import test from 'node:test'
import { classifyCoachFeedback, inspectHandObservation, insufficientObservationFeedback } from '../src/lib/coachEvidence.ts'
import { processCoachFrame } from '../src/lib/coachPipeline.ts'
import { createCoachSession } from '../src/lib/coachSession.ts'
import { evaluateHandShape } from '../src/lib/handAnalysis.ts'
import type { CoachFeedback } from '../src/types/coach.ts'

test('missing, invalid, tiny and off-screen hands yield no score or finger corrections', () => {
  const hand = Array.from({length:21},(_,i)=>({x:.3+i*.02,y:.5,z:0}))
  assert.equal(inspectHandObservation(hand,640,480),'observable')
  assert.equal(inspectHandObservation([],640,480),'missing')
  assert.equal(inspectHandObservation(hand.slice(1),640,480),'invalid')
  assert.equal(inspectHandObservation(hand.map(p=>({...p,x:p.x-.31})),640,480),'out-of-frame')
  assert.equal(inspectHandObservation(hand.map(p=>({...p,x:.5+(p.x-.5)*.1})),640,480),'too-distant')
  assert.equal(inspectHandObservation(hand.map(p=>({...p,z:NaN})),640,480),'invalid')
  for(const observation of ['missing','invalid','too-distant','out-of-frame'] as const) {
    const feedback=insufficientObservationFeedback('sample',observation,640,480,false)
    assert.equal(feedback.score,null)
    assert.equal(feedback.evaluation,null)
    assert.deepEqual(classifyCoachFeedback(feedback),{coaching:'retry-observation',eligibleMatch:false})
  }
  const target={shape:'fist' as const}
  const frame=processCoachFrame({source:'camera',target,session:{...createCoachSession(target),waveHistory:[],thumbHistory:[]},landmarks:hand.map(p=>({...p,x:p.x-.31})),width:640,height:480,now:10,requiredFrames:1,requiredDuration:1})
  assert.equal(frame.feedback.score,null)
  assert.equal(frame.session.success,false)
})

test('observable coaching can suggest a handshape correction but recording needs a full match', () => {
  const feedback: CoachFeedback={observation:'observable',source:'camera',status:'adjust',title:'',detail:'',score:55,progress:0,matched:false,motionComplete:false,landmarks:[],width:640,height:480,evaluation:{score:55,matched:false,fingers:{thumb:false,index:false,middle:false,ring:false,pinky:false},mismatches:['index'],framing:'good',tips:['请伸直食指'],landmarks:[]}}
  assert.deepEqual(classifyCoachFeedback(feedback),{coaching:'handshape',eligibleMatch:false})
  const success={...feedback,status:'success' as const,matched:true,score:90,progress:1,motionComplete:true,evaluation:{...feedback.evaluation!,matched:true,score:90}}
  assert.equal(classifyCoachFeedback(success).eligibleMatch,true)
  assert.equal(classifyCoachFeedback({...success,motionComplete:false}).eligibleMatch,false)
  assert.equal(classifyCoachFeedback({...success,observation:'invalid'}).eligibleMatch,false)
  assert.equal(classifyCoachFeedback({...success,evaluation:null}).eligibleMatch,false)
  assert.equal(classifyCoachFeedback({...success,source:'sample',motionComplete:false}).eligibleMatch,true)
})

test('degenerate landmarks spanning a plausible frame cannot falsely match closed fingers', () => {
  const points=[{x:.25,y:.45,z:0},...Array.from({length:20},()=>({x:.65,y:.55,z:0}))]
  assert.equal(inspectHandObservation(points,640,480),'invalid')
  const target={shape:'fist' as const}
  assert.equal(evaluateHandShape(points,target).matched,true,'legacy raw evaluator treated collapsed geometry as a fist')
  const frame=processCoachFrame({source:'camera',target,session:{...createCoachSession(target),waveHistory:[],thumbHistory:[]},landmarks:points,width:640,height:480,now:100,requiredFrames:1,requiredDuration:1})
  assert.equal(frame.feedback.observation,'invalid')
  assert.equal(frame.feedback.score,null)
  assert.equal(frame.session.success,false)
  assert.equal(classifyCoachFeedback(frame.feedback).eligibleMatch,false)
})
