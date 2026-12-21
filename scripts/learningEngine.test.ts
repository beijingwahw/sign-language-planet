import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultProgress, normalizeProgress } from '../src/lib/storage.ts'
import { reduceLearning } from '../src/lib/learningEngine.ts'

const base = defaultProgress()
test('learning engine completes a lesson once and schedules review', () => {
  const first = reduceLearning(base, { type: 'completeLesson', lessonId: 'hello', completedAt: '2026-01-01T00:00:00.000Z', activityDay: '2026-01-01' })
  const second = reduceLearning(first, { type: 'completeLesson', lessonId: 'hello', completedAt: '2026-01-02T00:00:00.000Z', activityDay: '2026-01-02' })
  assert.deepEqual(second.activityDates, ['2026-01-01'])
  assert.equal(Object.keys(second.reviews).length, 1)
})
test('learning engine rejects invalid quiz answers without changing state', () => {
  const result = reduceLearning(base, { type: 'submitQuiz', lessonId: 'hello', answer: 99, answeredAt: '2026-01-01T00:00:00.000Z', activityDay: '2026-01-01' })
  assert.deepEqual(result, base)
})
test('learning engine records practice immutably', () => {
  const result = reduceLearning(base, { type: 'recordPractice', record: { id: 'p1', lessonId: 'hello', score: 88, completedAt: '2026-01-01T00:00:00.000Z', source: 'camera' }, activityDay: '2026-01-01' })
  assert.equal(base.practices.length, 0)
  assert.equal(result.practices[0].id, 'p1')
})
test('learning engine updates reviews and keeps invalid review immutable', () => {
  const learned = reduceLearning(base, { type: 'completeLesson', lessonId: 'hello', completedAt: '2026-01-01T00:00:00.000Z', activityDay: '2026-01-01' })
  const reviewed = reduceLearning(learned, { type: 'markReview', lessonId: 'hello', outcome: 'remembered', reviewedAt: '2026-01-02T00:00:00.000Z', activityDay: '2026-01-02', allowEarly: false })
  assert.equal(reviewed.reviews.hello.reviewCount, 1)
  const unchanged = reduceLearning(base, { type: 'markReview', lessonId: 'missing', outcome: 'again', reviewedAt: '2026-01-02T00:00:00.000Z', activityDay: '2026-01-02', allowEarly: false })
  assert.deepEqual(unchanged, base)
})
test('learning engine bounds notes and removes blank notes', () => {
  const longText = 'x'.repeat(1200)
  const saved = reduceLearning(base, { type: 'saveNote', lessonId: 'hello', text: longText, updatedAt: '2026-01-01T00:00:00.000Z' })
  assert.equal(saved.notes.hello.text.length, 1000)
  const cleared = reduceLearning(saved, { type: 'saveNote', lessonId: 'hello', text: '   ', updatedAt: '2026-01-02T00:00:00.000Z' })
  assert.equal(cleared.notes.hello, undefined)
})
test('learning engine reset returns a clean default state', () => {
  const changed = reduceLearning(base, { type: 'toggleFavorite', lessonId: 'hello' })
  assert.deepEqual(reduceLearning(changed, { type: 'reset' }), defaultProgress())
})

test('storage clamps malformed practice scores to the learner-safe range', () => {
  const normalized = normalizeProgress({ ...defaultProgress(), practices: [{ id: 'bad', lessonId: 'hello', score: 140, completedAt: '2026-01-01T00:00:00.000Z', source: 'camera' }] })
  assert.equal(normalized.practices[0].score, 100)
})
test('storage keeps duplicate activity dates because they represent separate activities', () => {
  const normalized = normalizeProgress({ ...defaultProgress(), activityDates: ['2026-01-01', '2026-01-01', '2026-01-02'] })
  assert.deepEqual(normalized.activityDates, ['2026-01-01', '2026-01-01', '2026-01-02'])
})

test('learning engine ignores unknown lesson events', () => {
  assert.deepEqual(reduceLearning(base, { type: 'completeLesson', lessonId: 'unknown', completedAt: '2026-01-01T00:00:00.000Z', activityDay: '2026-01-01' }), base)
  assert.deepEqual(reduceLearning(base, { type: 'toggleFavorite', lessonId: 'unknown' }), base)
})
test('learning engine bounds weekly goals to the supported range', () => {
  const high = reduceLearning(base, { type: 'setWeeklyGoal', weeklyGoal: 99 })
  const low = reduceLearning(base, { type: 'setWeeklyGoal', weeklyGoal: 0 })
  const invalid = reduceLearning(base, { type: 'setWeeklyGoal', weeklyGoal: Number.NaN })
  assert.equal(high.weeklyGoal, 14)
  assert.equal(low.weeklyGoal, 1)
  assert.equal(invalid.weeklyGoal, base.weeklyGoal)
})
test('learning engine replace atomically swaps imported progress', () => {
  const imported = { ...defaultProgress(), completed: ['hello'], completedAt: { hello: '2026-01-01T00:00:00.000Z' }, lastLessonId: 'hello' }
  const replaced = reduceLearning(base, { type: 'replace', progress: imported })
  assert.deepEqual(replaced, imported)
  assert.deepEqual(reduceLearning(replaced, { type: 'reset' }), defaultProgress())
})
