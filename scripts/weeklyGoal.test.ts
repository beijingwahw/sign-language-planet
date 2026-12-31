import assert from 'node:assert/strict'
import test from 'node:test'
import { WEEKLY_GOAL_OPTIONS, normalizeWeeklyGoal, describeWeeklyGoalTransition } from '../src/lib/weeklyGoal.ts'
import { defaultProgress, normalizeProgress } from '../src/lib/storage.ts'
import { buildProgressBackup, parseProgressBackup, hasLearnerData } from '../src/lib/backup.ts'
import { reduceLearning } from '../src/lib/learningEngine.ts'

test('every legitimate stored or imported goal has exactly one selectable UI option', () => {
  assert.deepEqual(WEEKLY_GOAL_OPTIONS.map(o=>o.value),Array.from({length:14},(_,i)=>i+1))
  for(const goal of [1,3,9,14]){
    const p=normalizeProgress({...defaultProgress(),weeklyGoal:goal})
    const backup=parseProgressBackup(buildProgressBackup(p))
    assert.equal(backup.progress.weeklyGoal,goal)
    assert.equal(WEEKLY_GOAL_OPTIONS.filter(o=>o.value===goal).length,1)
    assert.equal(hasLearnerData(p),true)
    assert.equal(describeWeeklyGoalTransition(4,goal),`每周目标：当前 4 次 → 备份 ${goal} 次`)
  }
})

test('storage, reducer and import share bounded finite weekly goal semantics', () => {
  for(const value of [NaN,Infinity,-Infinity,null,undefined,'8']) assert.equal(normalizeWeeklyGoal(value),4)
  for(const value of [-1,2.7,100]){
    const normalized=normalizeWeeklyGoal(value)
    assert.equal(normalizeProgress({...defaultProgress(),weeklyGoal:value}).weeklyGoal,normalized)
    assert.equal(reduceLearning(defaultProgress(),{type:'setWeeklyGoal',weeklyGoal:value}).weeklyGoal,normalized)
  }
  assert.equal(normalizeProgress({...defaultProgress(),weeklyGoal:NaN}).weeklyGoal,4)
})
