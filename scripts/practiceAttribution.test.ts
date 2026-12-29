import assert from 'node:assert/strict'
import test from 'node:test'
import { eligibleAttemptRecord } from '../src/lib/practiceEvidence.ts'
import { defaultProgress } from '../src/lib/storage.ts'
import { reduceLearning } from '../src/lib/learningEngine.ts'
import type { AttributedCoachFeedback, PracticeAttempt } from '../src/types/coach.ts'

function success(attempt: PracticeAttempt): AttributedCoachFeedback {
  return { attempt, observation: 'observable', source: attempt.kind === 'camera' ? 'camera' : 'sample', status: 'success', title: '', detail: '', score: 90, progress: 1, matched: true, motionComplete: true, landmarks: [], width: 400, height: 400, evaluation: { score:90,matched:true,fingers:{thumb:true,index:true,middle:true,ring:true,pinky:true},mismatches:[],framing:'good',tips:[],landmarks:[] } }
}

test('history navigation and stale attempts cannot credit a different lesson or create a review', () => {
  const original: PracticeAttempt = { lessonId: 'good', id: 1, kind: 'camera' }
  const next: PracticeAttempt = { lessonId: 'hello', id: 2, kind: 'camera' }
  const feedback = success(original)
  const initial = defaultProgress()
  const first = eligibleAttemptRecord(feedback, original, 'good', null)
  assert.equal(first?.attempt.lessonId, 'good')
  assert.equal(eligibleAttemptRecord(feedback, original, 'hello', null), null)
  assert.equal(eligibleAttemptRecord(feedback, next, 'hello', null), null)
  assert.equal(eligibleAttemptRecord(feedback, original, 'good', original), null)
  assert.equal(eligibleAttemptRecord(feedback, null, 'good', null), null)
  const result = eligibleAttemptRecord(success(next), next, 'hello', null)!
  const completed = reduceLearning(initial, { type: 'completeLesson', lessonId: result.attempt.lessonId, completedAt:'2026-12-28T10:00:00Z',activityDay:'2026-12-28' })
  assert.deepEqual(completed.completed, ['hello'])
  assert.deepEqual(Object.keys(completed.reviews), ['hello'])
})

test('late photo analysis cannot be mistaken for a new photo, official sample or camera repetition', () => {
  const photo: PracticeAttempt = { lessonId: 'hello', id: 1,kind:'photo' }
  const sample: PracticeAttempt = { lessonId: 'hello', id: 2, kind:'official' }
  const retry: PracticeAttempt = { lessonId: 'hello', id: 3, kind:'photo' }
  assert.equal(eligibleAttemptRecord(success(photo), sample, 'hello', null), null)
  assert.equal(eligibleAttemptRecord(success(photo), retry, 'hello', null), null)
  assert.equal(eligibleAttemptRecord(success(sample), sample, 'hello', null), null)
  assert.equal(eligibleAttemptRecord(success(retry), retry, 'hello', null)?.source, 'photo')
})
