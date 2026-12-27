import assert from 'node:assert/strict'
import test from 'node:test'
import { LESSONS } from '../src/data/lessons.ts'
import { getLessonTrust } from '../src/lib/lessonTrust.ts'

test('all lesson provenance fails closed when specific language or review evidence is missing', () => {
  for (const lesson of LESSONS) {
    const trust = getLessonTrust(lesson)
    assert.match(trust.reviewStatus, /尚未提供/)
    if (lesson.id !== 'love' && lesson.id !== 'thanks') {
      assert.equal(trust.languageStatus, 'unlabelled')
      assert.equal(trust.reference, null)
      assert.match(trust.language, /不指定|尚未标注/)
    }
  }
})

test('ILY reference documents ASL context without asserting curriculum validation', () => {
  const trust = getLessonTrust(LESSONS.find((lesson) => lesson.id === 'love')!)
  assert.equal(trust.languageStatus, 'documented-context')
  assert.match(trust.language, /ASL/)
  assert.match(trust.reference!.url, /^https:\/\/www\.lifeprint\.com\//)
  assert.match(trust.reference!.status, /并未审核/)
})

test('existing thanks source remains linked and explicitly unverified', () => {
  const lesson = LESSONS.find((item) => item.id === 'thanks')!
  const trust = getLessonTrust(lesson)
  assert.equal(trust.languageStatus, 'course-claim-unverified')
  assert.equal(trust.reference?.url, lesson.reference?.url)
  assert.match(trust.reference!.status, /未能核验/)
  assert.match(trust.language, /待核验/)
})
