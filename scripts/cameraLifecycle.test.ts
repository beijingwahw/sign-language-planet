import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceFrameEpoch,
  beginCameraSession,
  cancelCameraSession,
  createCameraLifecycle,
  isCameraCallbackCurrent,
  stopMediaTracks,
} from '../src/lib/cameraLifecycle.ts'

test('camera lifecycle invalidates callbacks when a session is replaced or cancelled', () => {
  const first = beginCameraSession(createCameraLifecycle())
  assert.equal(isCameraCallbackCurrent(first.state, first.generation), true)

  const second = beginCameraSession(first.state)
  assert.equal(isCameraCallbackCurrent(second.state, first.generation), false)
  assert.equal(isCameraCallbackCurrent(second.state, second.generation), true)

  const cancelled = cancelCameraSession(second.state)
  assert.equal(isCameraCallbackCurrent(cancelled, second.generation), false)
})

test('camera lifecycle rejects stale frame epochs', () => {
  const session = beginCameraSession(createCameraLifecycle())
  const next = advanceFrameEpoch(session.state)
  assert.equal(isCameraCallbackCurrent(next.state, session.generation, session.state.frameEpoch), false)
  assert.equal(isCameraCallbackCurrent(next.state, session.generation, next.frameEpoch), true)
})

test('camera lifecycle stops every media track during cleanup', () => {
  let stopped = 0
  stopMediaTracks({
    getTracks: () => [
      { stop: () => { stopped += 1 } },
      { stop: () => { stopped += 1 } },
    ],
  })
  assert.equal(stopped, 2)
})
