import assert from 'node:assert/strict'
import test from 'node:test'
import {
  acknowledgeShutdown,
  createCoachTransport,
  forceTerminate,
  queueFrame,
  requestShutdown,
  resolveFrame,
  rotateCoachTransport,
} from '../src/lib/coachTransport.ts'

test('transport coalesces pending frames and preserves frame ownership', () => {
  let state = createCoachTransport<string>(4)
  const first = queueFrame(state, 'first')
  state = first.state
  assert.equal(first.dispatch?.frameEpoch, 1)

  const second = queueFrame(state, 'second')
  state = second.state
  const third = queueFrame(state, 'latest')
  state = third.state
  assert.equal(second.dispatch, null)
  assert.equal(third.dispatch, null)
  assert.equal(state.pending?.payload, 'latest')

  const resolved = resolveFrame(state, { type: 'frame-result', generation: 4, frameEpoch: 1, result: 'done' })
  assert.equal(resolved.stale, false)
  assert.equal(resolved.result, 'done')
  assert.equal(resolved.dispatch?.payload, 'latest')
  assert.equal(resolved.dispatch?.frameEpoch, 3)
})

test('transport discards stale generation and frame responses', () => {
  let state = createCoachTransport<string>(2)
  state = queueFrame(state, 'old').state
  const staleGeneration = resolveFrame(state, { type: 'frame-result', generation: 1, frameEpoch: 1, result: 'bad' })
  assert.equal(staleGeneration.stale, true)
  assert.equal(staleGeneration.result, null)
  const rotated = rotateCoachTransport(state, 3)
  const staleEpoch = resolveFrame(rotated, { type: 'frame-result', generation: 2, frameEpoch: 1, result: 'old' })
  assert.equal(staleEpoch.stale, true)
  assert.equal(staleEpoch.dispatch, null)
})

test('transport waits for graceful shutdown ack and supports forced termination', () => {
  let state = createCoachTransport<string>(1)
  state = queueFrame(state, 'in-flight').state
  const requested = requestShutdown(state)
  assert.equal(requested.canTerminate, false)
  assert.equal(requested.state.shutdownRequested, true)
  assert.equal(requested.state.pending, null)

  const acknowledged = acknowledgeShutdown(requested.state)
  assert.equal(acknowledged.canTerminate, true)
  assert.equal(acknowledged.state.active, false)
  assert.equal(acknowledged.state.inFlight, null)

  const restarted = rotateCoachTransport(acknowledged.state, 2)
  assert.equal(restarted.active, true)
  assert.equal(restarted.generation, 2)
  assert.equal(forceTerminate(restarted).active, false)
})
