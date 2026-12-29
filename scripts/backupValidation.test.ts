import assert from 'node:assert/strict'
import test from 'node:test'
import { buildProgressBackup, hasLearnerData, parseProgressBackup } from '../src/lib/backup.ts'
import { defaultProgress } from '../src/lib/storage.ts'

const wrap=(data:unknown)=>JSON.stringify({app:'sign-language-planet',version:1,exportedAt:'2026-12-28T10:00:00Z',data})

test('a structurally empty or partial backup cannot pass destructive restore validation', () => {
  for(const data of [{}, {notes:{}}, {...defaultProgress(),practices:{}}, {...defaultProgress(),weeklyGoal:null}]) {
    assert.throws(()=>parseProgressBackup(wrap(data)),/缺少必要/)
  }
})

test('real version 1 backup round-trips; a valid empty backup is explicitly identified', () => {
  const progress={...defaultProgress(),weeklyGoal:8,notes:{hello:{text:'练习',updatedAt:'2026-12-28T10:00:00Z'}},activityDates:['2026-12-28','2026-12-28']}
  const restored=parseProgressBackup(buildProgressBackup(progress))
  assert.deepEqual(restored.progress,progress)
  assert.deepEqual(restored.adjustedFields,[])
  assert.equal(restored.empty,false)
  assert.equal(parseProgressBackup(buildProgressBackup(defaultProgress())).empty,true)
  assert.equal(hasLearnerData({...defaultProgress(),weeklyGoal:8}),true)
})

test('normalized malformed evidence is disclosed rather than silently presented as an exact backup', () => {
  const data={...defaultProgress(),practices:[{id:'p',lessonId:'hello',score:130,source:'camera',completedAt:'2026-12-28T10:00:00Z'}]}
  const restored=parseProgressBackup(wrap(data))
  assert.deepEqual(restored.adjustedFields,['练习记录'])
  assert.equal(restored.progress.practices[0].score,100)
})
