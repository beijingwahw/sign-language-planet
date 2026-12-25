import assert from 'node:assert/strict'
import test from 'node:test'
import { assessFramePerformance, detectLongTaskCapability, getFrameAge, summarizePerformanceWindow } from '../src/lib/coachPerformance.ts'

const provenance = { generation: 3, frameEpoch: 8, capturedAt: 1000, analyzedAt: 1100 }

test('performance evidence detects longtask capability without probing the browser', () => {
  assert.equal(detectLongTaskCapability(['navigation', 'longtask']), 'supported')
  assert.equal(detectLongTaskCapability(['navigation']), 'unsupported')
  assert.equal(detectLongTaskCapability(undefined), 'unsupported')
})

test('performance evidence reports frame age and stays good within budgets', () => {
  assert.equal(getFrameAge(provenance), 100)
  const evidence = assessFramePerformance({
    provenance,
    currentGeneration: 3,
    currentFrameEpoch: 8,
    longTaskCapability: 'supported',
    longTasks: [{ startTime: 1020, duration: 20 }],
  })
  assert.equal(evidence.status, 'good')
  assert.equal(evidence.frameAge, 100)
  assert.equal(evidence.longTaskDuration, 20)
})

test('performance evidence marks stale provenance and long frames inconclusive or degraded', () => {
  const stale = assessFramePerformance({
    provenance,
    currentGeneration: 4,
    currentFrameEpoch: 8,
    longTaskCapability: 'supported',
  })
  assert.deepEqual([stale.status, stale.reason], ['inconclusive', 'stale-frame'])

  const slow = assessFramePerformance({
    provenance: { ...provenance, analyzedAt: 1500 },
    currentGeneration: 3,
    currentFrameEpoch: 8,
    longTaskCapability: 'supported',
    maxFrameAge: 250,
  })
  assert.deepEqual([slow.status, slow.reason], ['degraded', 'frame-age'])
})

test('performance evidence is inconclusive when longtask telemetry is unavailable', () => {
  const evidence = assessFramePerformance({
    provenance,
    currentGeneration: 3,
    currentFrameEpoch: 8,
    longTaskCapability: 'unsupported',
  })
  assert.deepEqual([evidence.status, evidence.reason], ['inconclusive', 'longtask-unsupported'])
})

test('performance evidence rejects backwards frame timestamps', () => {
  const evidence = assessFramePerformance({
    provenance: { ...provenance, analyzedAt: 900 },
    currentGeneration: 3,
    currentFrameEpoch: 8,
    longTaskCapability: 'supported',
  })
  assert.deepEqual([evidence.status, evidence.reason, evidence.frameAge], ['inconclusive', 'invalid-timestamps', null])
})

test('performance window summary never upgrades partial evidence to a pass', () => {
  const good = assessFramePerformance({ provenance, currentGeneration: 3, currentFrameEpoch: 8, longTaskCapability: 'supported' })
  const unsupported = assessFramePerformance({ provenance, currentGeneration: 3, currentFrameEpoch: 8, longTaskCapability: 'unsupported' })
  const degraded = assessFramePerformance({
    provenance: { ...provenance, analyzedAt: 1500 }, currentGeneration: 3, currentFrameEpoch: 8,
    longTaskCapability: 'supported', maxFrameAge: 250,
  })
  assert.deepEqual(summarizePerformanceWindow([]), {
    status: 'inconclusive', sampleCount: 0, observedCount: 0, inconclusiveCount: 0,
    degradedCount: 0, maxFrameAge: null, maxLongTaskDuration: null, reason: 'no-samples',
  })
  assert.equal(summarizePerformanceWindow([good, unsupported]).status, 'inconclusive')
  assert.equal(summarizePerformanceWindow([good, degraded]).status, 'degraded')
  assert.equal(summarizePerformanceWindow([good, good]).status, 'good')
})

test('performance window summary keeps missing good metrics nullable', () => {
  const summary = summarizePerformanceWindow([{
    status: 'good', capability: 'supported', frameAge: 100, longTaskDuration: null, reason: 'within-budget',
  }])
  assert.deepEqual(summary, {
    status: 'good', sampleCount: 1, observedCount: 1, inconclusiveCount: 0,
    degradedCount: 0, maxFrameAge: 100, maxLongTaskDuration: null, reason: 'within-budget',
  })
})
