import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceStability, appendRecentThumbPoint, appendRecentWavePoint, createCoachSession, resetStability } from '../src/lib/coachSession.ts'
import { processCoachFrame } from '../src/lib/coachPipeline.ts'

const target = { shape: 'open' as const }

function pipelineSession() {
  return { ...createCoachSession(target), waveHistory: [], thumbHistory: [] }
}

test('coach pipeline emits a camera no-hand state without mutating the session', () => {
  const session = pipelineSession()
  const result = processCoachFrame({
    source: 'camera', target, session, landmarks: [], now: 100, width: 640, height: 480,
    requiredFrames: 3, requiredDuration: 300,
  })
  assert.equal(result.feedback.status, 'no-hand')
  assert.equal(result.feedback.motionComplete, true)
  assert.deepEqual(session, pipelineSession())
  assert.notEqual(result.session, session)
})

test('coach pipeline routes malformed landmarks to an adjustment state', () => {
  const session = pipelineSession()
  const landmarks = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }))
  const result = processCoachFrame({
    source: 'camera', target, session, landmarks, now: 100, width: 640, height: 480,
    requiredFrames: 3, requiredDuration: 300,
  })
  assert.equal(result.feedback.status, 'adjust')
  assert.equal(result.feedback.matched, false)
  assert.equal(result.session.stableFrames, 0)
})

test('starts with no stability progress', () => {
  const session = createCoachSession(target)
  assert.equal(session.stableFrames, 0)
  assert.equal(session.stableSince, null)
  assert.equal(session.success, false)
})

test('advances stability without mutating the previous state', () => {
  const initial = createCoachSession(target)
  const first = advanceStability(initial, 100, 3, 300)
  const second = advanceStability(first.session, 250, 3, 300)
  assert.equal(initial.stableFrames, 0)
  assert.equal(first.session.stableFrames, 1)
  assert.equal(first.progress, 0)
  assert.equal(second.session.stableFrames, 2)
  assert.equal(second.progress, 0.5)
  assert.equal(second.succeeded, false)
})

test('marks success only after both frame and duration thresholds', () => {
  let session = createCoachSession(target)
  session = advanceStability(session, 1000, 2, 300).session
  const beforeDuration = advanceStability(session, 1200, 2, 300)
  assert.equal(beforeDuration.succeeded, false)
  const complete = advanceStability(beforeDuration.session, 1300, 2, 300)
  assert.equal(complete.succeeded, true)
  assert.equal(complete.session.success, true)
  assert.equal(complete.progress, 1)
})

test('reset clears stability but preserves target and motion state', () => {
  const progressed = { ...createCoachSession(target), stableFrames: 4, stableSince: 20, motionComplete: true, success: true }
  const reset = resetStability(progressed)
  assert.deepEqual(reset.target, target)
  assert.equal(reset.stableFrames, 0)
  assert.equal(reset.stableSince, null)
  assert.equal(reset.motionComplete, true)
  assert.equal(reset.success, false)
})

test('wave detector needs sustained directional reversals', async () => {
  const { detectWave } = await import('../src/lib/handAnalysis.ts')
  const quiet = Array.from({ length: 6 }, (_, index) => ({ x: 0.4, y: 0.4, time: index * 150 }))
  assert.equal(detectWave(quiet), false)
  const wave = [0, 0.1, 0.2, 0.1, 0, -0.1, 0, 0.1].map((x, index) => ({ x, y: 0.4, time: index * 150 }))
  assert.equal(detectWave(wave), true)
})

test('thumb-bend detector requires two bends and ends extended', async () => {
  const { detectThumbBends } = await import('../src/lib/handAnalysis.ts')
  const samples = [0.8, 0.8, 0.2, 0.2, 0.8, 0.2, 0.8].map((extension, index) => ({ extension, time: index * 300 }))
  assert.equal(detectThumbBends(samples), true)
  assert.equal(detectThumbBends(samples.slice(0, 5)), false)
})


test('history helpers keep the current motion window without mutating input', () => {
  const wave = [{ x: 0, y: 0, time: 0 }]
  const nextWave = appendRecentWavePoint(wave, { x: 1, y: 0, time: 4100 })
  assert.equal(wave.length, 1)
  assert.deepEqual(nextWave.map((point) => point.time), [4100])

  const thumb = [{ extension: 0.8, time: 0 }]
  const nextThumb = appendRecentThumbPoint(thumb, { extension: 0.2, time: 5001 })
  assert.equal(thumb.length, 1)
  assert.deepEqual(nextThumb.map((point) => point.time), [5001])
})


test('history helpers discard invalid motion samples', () => {
  const wave = appendRecentWavePoint([], { x: Number.NaN, y: 0, time: 100 })
  const thumb = appendRecentThumbPoint([], { extension: Number.POSITIVE_INFINITY, time: 100 })
  assert.deepEqual(wave, [])
  assert.deepEqual(thumb, [])
})

test('stability thresholds remain finite for invalid configuration values', () => {
  const result = advanceStability(createCoachSession(target), 100, 0, 0)
  assert.equal(Number.isFinite(result.progress), true)
  assert.equal(result.progress, 0)
  assert.equal(result.succeeded, false)

  const nonFinite = advanceStability(createCoachSession(target), 100, Number.NaN, Number.POSITIVE_INFINITY)
  assert.equal(Number.isFinite(nonFinite.progress), true)

  const invalidTime = advanceStability(createCoachSession(target), Number.NaN, 3, 300)
  assert.equal(Number.isFinite(invalidTime.progress), true)
  assert.equal(invalidTime.progress, 0)

  const corruptSession = { ...createCoachSession(target), stableFrames: Number.NaN, stableSince: Number.NaN }
  const recovered = advanceStability(corruptSession, 100, 3, 300)
  assert.equal(Number.isFinite(recovered.progress), true)
  assert.equal(recovered.session.stableFrames, 1)

  const negative = advanceStability({ ...createCoachSession(target), stableFrames: -10 }, 100, 3, 300)
  assert.equal(negative.session.stableFrames, 1)
})


test('stability progress never becomes negative when timestamps move backwards', () => {
  let session = createCoachSession(target)
  session = advanceStability(session, 1000, 3, 300).session
  const backwards = advanceStability(session, 900, 3, 300)
  assert.equal(backwards.progress, 0)
  assert.equal(backwards.succeeded, false)
})

test('successful stability stays successful if a later frame is processed', () => {
  let session = createCoachSession(target)
  session = advanceStability(session, 0, 1, 1).session
  assert.equal(session.success, false)
  session = advanceStability(session, 1, 1, 1).session
  assert.equal(session.success, true)
  const later = advanceStability(session, 2, 1, 1)
  assert.equal(later.session.success, true)
})
