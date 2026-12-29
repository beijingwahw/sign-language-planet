import assert from 'node:assert/strict'
import test from 'node:test'
import { applyReviewOutcome, createReviewEntry, formatDueDate, isReviewDue } from '../src/lib/review.ts'

test('review due status and label agree for the whole local calendar day', () => {
  const entry = createReviewEntry(new Date(2026,11,27,15).toISOString())
  const morning = new Date(2026,11,28,9)
  assert.equal(isReviewDue(entry,new Date(2026,11,27,23,59)),false)
  assert.equal(isReviewDue(entry,morning),true)
  assert.equal(formatDueDate(entry.dueDate,morning),'今天')
  const reviewed = applyReviewOutcome(entry,'remembered',morning)!
  assert.equal(reviewed.lastReviewedAt,morning.toISOString())
  assert.equal(formatDueDate(reviewed.dueDate,morning),'3天后')
  assert.equal(isReviewDue(reviewed,new Date(2026,11,28,18)),false)
  assert.equal(applyReviewOutcome(reviewed,'again',new Date(2026,11,28,18),true),null)
  assert.equal(formatDueDate(entry.dueDate,new Date(2026,11,29,9)),'已逾期')
})

test('calendar review schedule survives daylight-saving transition and existing timestamp data', () => {
  const previous=process.env.TZ
  try {
    for (const zone of ['Asia/Shanghai','America/New_York']) {
      process.env.TZ=zone
      const learned=new Date(2026,2,7,15)
      const entry=createReviewEntry(learned.toISOString())
      assert.equal(new Date(entry.dueDate).getDate(),8)
      assert.equal(new Date(entry.dueDate).getHours(),15)
      const midnight=new Date(2026,2,8,0)
      assert.equal(isReviewDue(entry,midnight),true)
      assert.equal(formatDueDate(entry.dueDate,midnight),'今天')
      const next=applyReviewOutcome(entry,'again',midnight)!
      assert.equal(new Date(next.dueDate).getDate(),9)
      assert.equal(formatDueDate(next.dueDate,midnight),'明天')
    }
  } finally {
    if(previous===undefined) delete process.env.TZ
    else process.env.TZ=previous
  }
})
