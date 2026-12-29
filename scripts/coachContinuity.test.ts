import assert from 'node:assert/strict'
import test from 'node:test'
import { createCoachSession, advanceStability } from '../src/lib/coachSession.ts'
import { interruptCoachEvidence, hasCoachObservationGap } from '../src/lib/coachPipeline.ts'

test('thirteen matching frames plus a post-interruption match are not a continuous hold', () => {
  let session = { ...createCoachSession({shape:'open',motion:'wave'}), waveHistory:[{x:0,y:0,time:0}],thumbHistory:[],motionComplete:true }
  for (let i=0;i<13;i++) session={...session,...advanceStability(session,i*110,14,1300).session}
  assert.equal(session.stableFrames,13)
  assert.equal(session.success,false)
  assert.equal(hasCoachObservationGap(1320,6890,330),true)
  const reset = interruptCoachEvidence(session)
  assert.equal(reset.motionComplete,false)
  assert.deepEqual(reset.waveHistory,[])
  const first = advanceStability(reset,6890,14,1300)
  assert.equal(first.succeeded,false)
  assert.equal(first.session.stableFrames,1)
  let continued=first
  for(let i=1;i<14;i++) continued=advanceStability(continued.session,6890+i*110,14,1300)
  assert.equal(continued.succeeded,true)
  assert.equal(interruptCoachEvidence({...reset,...continued.session}).success,true)
  assert.equal(session.stableFrames,13)
})

test('normal frame jitter is allowed while explicit media loss and backwards time reset evidence', () => {
  assert.equal(hasCoachObservationGap(null,1000,330),false)
  assert.equal(hasCoachObservationGap(1000,1250,330),false)
  assert.equal(hasCoachObservationGap(1000,999,330),true)
  const state = {...createCoachSession({shape:'thumbs-up',motion:'thumb-bend'}),stableFrames:3,stableSince:100,thumbHistory:[{extension:1,time:100}],waveHistory:[]}
  const next=interruptCoachEvidence(state)
  assert.equal(next.stableFrames,0)
  assert.equal(next.stableSince,null)
  assert.deepEqual(next.thumbHistory,[])
})
