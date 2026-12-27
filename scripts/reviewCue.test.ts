import assert from 'node:assert/strict'
import test from 'node:test'
import { LESSONS } from '../src/data/lessons.ts'
import { getReviewCue } from '../src/lib/reviewCue.ts'
import { applyReviewOutcome, createReviewEntry } from '../src/lib/review.ts'

test('every current lesson has distinct context cues and a direct recall option', () => {
  for (const lesson of LESSONS) {
    const direct = getReviewCue(lesson.id, 0)
    assert.equal(direct.context, null)
    assert.ok(direct.total >= 3, lesson.id)
    const contextual = Array.from({ length: direct.total - 1 }, (_, i) => getReviewCue(lesson.id, i + 1).context)
    assert.ok(contextual.every((cue) => typeof cue === 'string' && cue.length > 0))
    assert.equal(new Set(contextual).size, contextual.length)
    assert.deepEqual(getReviewCue(lesson.id, direct.total), direct)
  }
})

test('cue changes are deterministic and never modify the review entry or scheduler', () => {
  const entry = createReviewEntry('2026-01-01T00:00:00.000Z')
  const before = { ...entry }
  const now = new Date('2026-01-02T12:00:00.000Z')
  const next = applyReviewOutcome(entry, 'remembered', now)
  assert.equal(getReviewCue('hello', entry.reviewCount).context, null)
  assert.notEqual(getReviewCue('hello', next!.reviewCount).context, null)
  assert.deepEqual(getReviewCue('hello', next!.reviewCount), getReviewCue('hello', next!.reviewCount))
  assert.deepEqual(entry, before)
  assert.deepEqual(applyReviewOutcome(entry, 'remembered', now), next)
})

test('unknown lessons or invalid indices degrade to direct recall safely', () => {
  assert.deepEqual(getReviewCue('missing', 10), { index: 0, total: 1, context: null })
  assert.deepEqual(getReviewCue('constructor', 10), { index: 0, total: 1, context: null })
  for (const value of [NaN, Infinity, -1]) assert.equal(getReviewCue('hello', value).context, null)
})
