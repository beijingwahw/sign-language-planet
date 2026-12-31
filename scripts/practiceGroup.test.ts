import assert from 'node:assert/strict'
import test from 'node:test'
import { addGroupMatch, settleGroupMatch, summarizeGroup, type GroupMatch } from '../src/lib/practiceGroup.ts'
import type { PracticeAttempt } from '../src/types/coach.ts'

const camera: PracticeAttempt = { lessonId: 'good', id: 1, kind: 'camera' }
const second: PracticeAttempt = { lessonId: 'good', id: 2, kind: 'camera' }

test('group counts only its own distinct settled camera attempts, not global learner history', () => {
  const empty: readonly GroupMatch[] = []
  const pending = addGroupMatch(empty, camera, 92)
  assert.deepEqual(summarizeGroup(pending, 3), { scores: [], unconfirmedCount: 0 })
  assert.equal(addGroupMatch(pending, camera, 100), pending)
  assert.equal(addGroupMatch(pending, { lessonId: 'good', id: 3, kind: 'photo' }, 100), pending)
  assert.equal(addGroupMatch(pending, { ...second }, NaN), pending)
  const first = settleGroupMatch(pending, camera, true)
  assert.deepEqual(summarizeGroup(first, 3), { scores: [92], unconfirmedCount: 0 })
  assert.deepEqual(empty, [])
  const both = settleGroupMatch(addGroupMatch(first, second, 99), second, false)
  assert.deepEqual(summarizeGroup(both, 3), { scores: [92, 99], unconfirmedCount: 1 })
  assert.deepEqual(summarizeGroup(both, 1), { scores: [99], unconfirmedCount: 1 })
  assert.equal(settleGroupMatch(both, second, true), both, 'duplicate acknowledgement changed an already settled attempt')
})

test('late or cloned attempt acknowledgement cannot change a new group', () => {
  const fresh: PracticeAttempt = { ...camera }
  const pending = addGroupMatch([], fresh, 90)
  assert.equal(settleGroupMatch(pending, camera, true), pending)
  assert.equal(settleGroupMatch(pending, { ...fresh }, true), pending)
  assert.deepEqual(summarizeGroup(settleGroupMatch(pending, fresh, true), 3), { scores: [90], unconfirmedCount: 0 })
  const reset: readonly GroupMatch[] = []
  assert.equal(settleGroupMatch(reset, fresh, true), reset)
})
