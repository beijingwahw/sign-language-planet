import assert from 'node:assert/strict'
import test from 'node:test'
import {
  advanceFrameEpoch,
  beginCameraSession,
  canProcessVideoFrame,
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

test('camera lifecycle pauses processing for hidden, unready, or muted video', () => {
  const session = beginCameraSession(createCameraLifecycle())
  const base = { visibility: 'visible', readyState: 2, videoWidth: 640, videoHeight: 480, track: { readyState: 'live' as const } }
  assert.equal(canProcessVideoFrame(session.state, session.generation, base), true)
  assert.equal(canProcessVideoFrame(session.state, session.generation, { ...base, visibility: 'hidden' }), false)
  assert.equal(canProcessVideoFrame(session.state, session.generation, { ...base, readyState: 1 }), false)
  assert.equal(canProcessVideoFrame(session.state, session.generation, { ...base, track: { readyState: 'live', muted: true } }), false)
  assert.equal(canProcessVideoFrame(session.state, session.generation, { ...base, track: { readyState: 'ended' } }), false)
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

test('a missing video track is not observable camera evidence', () => {
  const session = beginCameraSession(createCameraLifecycle())
  assert.equal(canProcessVideoFrame(session.state, session.generation, { visibility:'visible', readyState:2, videoWidth:640,videoHeight:480 }), false)
})
