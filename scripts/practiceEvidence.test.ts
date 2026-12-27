import assert from 'node:assert/strict'
import test from 'node:test'
import { practiceRecordSource, settlePhotoRead, summarizePracticeEvidence } from '../src/lib/practiceEvidence.ts'
import { defaultProgress, localDay, normalizeProgress } from '../src/lib/storage.ts'
import { reduceLearning } from '../src/lib/learningEngine.ts'
import type { PracticeRecord } from '../src/lib/storage.ts'

test('official examples never become learner records while photo evidence stays separate', () => {
  assert.equal(practiceRecordSource({ source: 'sample', status: 'success', score: 100 }, 'official'), null)
  assert.equal(practiceRecordSource({ source: 'sample', status: 'success', score: 100 }, 'photo'), 'photo')
  assert.equal(practiceRecordSource({ source: 'camera', status: 'success', score: 88 }, 'official'), 'camera')
  assert.equal(practiceRecordSource({ source: 'camera', status: 'adjust', score: 88 }, 'official'), null)
  assert.equal(practiceRecordSource({ source: 'camera', status: 'success', score: NaN }, 'official'), null)
})

test('legacy examples and static photos cannot inflate the best camera score', () => {
  const date = new Date('2026-01-01T12:00:00Z')
  const sample: PracticeRecord = { id: 'demo', lessonId: 'hello', completedAt: date.toISOString(), score: 100, source: 'sample' }
  const photo: PracticeRecord = { ...sample, id: 'photo', source: 'photo' }
  const camera: PracticeRecord = { ...sample, id: 'camera', source: 'camera', score: 81 }
  assert.deepEqual(summarizePracticeEvidence([sample], localDay(date)), { cameraCount: 0, bestScore: 0, todayPractice: false })
  assert.deepEqual(summarizePracticeEvidence([sample, photo, camera], localDay(date)), { cameraCount: 1, bestScore: 81, todayPractice: true })
  assert.deepEqual(summarizePracticeEvidence([photo], localDay(date)), { cameraCount: 0, bestScore: 0, todayPractice: true })
  const start = defaultProgress()
  assert.strictEqual(reduceLearning(start, { type: 'recordPractice', record: sample, activityDay: localDay(date) }), start)
})

test('failed photo decode releases loading before invalidating its request; stale result is ignored', () => {
  const calls: string[] = []
  let current = 2
  assert.equal(settlePhotoRead(1, current, () => calls.push('release')), false)
  assert.equal(settlePhotoRead(2, current, () => calls.push('release'), () => { calls.push('cleanup'); current++ }), true)
  assert.equal(settlePhotoRead(2, current, () => calls.push('late-release')), false)
  assert.deepEqual(calls, ['release', 'cleanup'])
})

test('upgrading preserves historical practice provenance, review schedule and calendar activity', () => {
  const day = '2026-01-01'
  const completedAt = day + 'T12:00:00Z'
  const learned = reduceLearning(defaultProgress(), { type: 'completeLesson', lessonId: 'hello', completedAt, activityDay: day })
  const legacy = {
    ...learned,
    practices: [
      { id: 'legacy-demo', lessonId: 'hello', completedAt, score: 99, source: 'sample' },
      { id: 'legacy-camera', lessonId: 'hello', completedAt, score: 82, source: 'camera' },
    ],
    activityDates: [day, day, day],
  }
  const restored = normalizeProgress(JSON.parse(JSON.stringify(legacy)))
  assert.deepEqual(restored.practices, legacy.practices)
  assert.deepEqual(restored.activityDates, legacy.activityDates)
  assert.deepEqual(restored.reviews.hello, { ...legacy.reviews.hello, lastReviewedAt: undefined, lastResult: undefined })
  assert.deepEqual(restored.completed, legacy.completed)
  assert.equal(summarizePracticeEvidence(restored.practices, localDay(new Date(completedAt))).bestScore, 82)
})
