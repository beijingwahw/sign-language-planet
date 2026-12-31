import assert from 'node:assert/strict'
import test from 'node:test'
import { isCalendarDay, summarizeActivityCalendar } from '../src/lib/activityCalendar.ts'
import { appendActivityDay, defaultProgress, normalizeProgress } from '../src/lib/storage.ts'
import { buildProgressBackup, parseProgressBackup } from '../src/lib/backup.ts'

test('activity day validation rejects impossible dates and backup preview discloses normalization', () => {
  for (const value of ['2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-06-00', '0000-01-01', null]) assert.equal(isCalendarDay(value), false)
  for (const value of ['2000-02-29','2024-02-29','2026-12-31']) assert.equal(isCalendarDay(value), true)
  const activityDates=['2026-12-29','2026-12-29','2026-02-29','2027-01-01']
  const normalized=normalizeProgress({...defaultProgress(),activityDates})
  assert.deepEqual(normalized.activityDates,['2026-12-29','2026-12-29','2027-01-01'])
  const backup=parseProgressBackup(buildProgressBackup({...defaultProgress(),activityDates}))
  assert.ok(backup.adjustedFields.includes('活动日期'))
  assert.deepEqual(backup.progress.activityDates,normalized.activityDates)
  assert.deepEqual(appendActivityDay(['2026-12-29'],'2026-02-29'),['2026-12-29'])
})

test('week total equals chart, counts repeated days and excludes future dates until their local day', () => {
  const dates=['2026-12-27','2026-12-28','2026-12-29','2026-12-29','2026-12-31','2027-01-04','2026-02-30']
  const view=summarizeActivityCalendar(dates,new Date(2026,11,29,10))
  assert.equal(view.todayIndex,1)
  assert.deepEqual(view.days.map(d=>d.key),['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'])
  assert.deepEqual(view.days.map(d=>d.count),[1,2,0,0,0,0,0])
  assert.equal(view.weekCount,view.days.reduce((sum,day)=>sum+day.count,0))
  assert.equal(view.weekCount,3)
  assert.equal(view.streak,3)
  assert.equal(view.futureCount,2)
  const later=summarizeActivityCalendar(dates,new Date(2026,11,31,0,1))
  assert.equal(later.weekCount,4)
  assert.equal(later.futureCount,1)
  assert.equal(later.streak,1)
})

test('local calendar week and streak are stable over DST and date rollover', () => {
  const previous=process.env.TZ
  try {
    for (const zone of ['Asia/Shanghai','America/New_York']) {
      process.env.TZ=zone
      const dates=['2026-03-06','2026-03-07','2026-03-08']
      const sunday=summarizeActivityCalendar(dates,new Date(2026,2,8,0,1))
      assert.equal(sunday.weekCount,3)
      assert.equal(sunday.streak,3)
      const monday=summarizeActivityCalendar(dates,new Date(2026,2,9,0,1))
      assert.equal(monday.weekCount,0)
      assert.equal(monday.streak,3)
      assert.equal(monday.days[0].key,'2026-03-09')
    }
  } finally {
    if(previous===undefined) delete process.env.TZ
    else process.env.TZ=previous
  }
})
