import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeDailyGoal } from '../src/lib/dailyGoal.ts'
import { defaultProgress, localDay } from '../src/lib/storage.ts'
import { reduceLearning } from '../src/lib/learningEngine.ts'

const now = new Date(2027,0,1,12)
const tomorrow = new Date(2027,0,2,12)
test('daily goal recognizes course OR logged recall without AI and never double counts',()=>{
  const empty=defaultProgress()
  assert.deepEqual(summarizeDailyGoal(empty,now),{lesson:false,review:false,reached:false})
  const learning=reduceLearning(empty,{type:'completeLesson',lessonId:'hello',completedAt:now.toISOString(),activityDay:localDay(now)})
  assert.deepEqual(summarizeDailyGoal(learning,now),{lesson:true,review:false,reached:true})
  assert.equal(summarizeDailyGoal(learning,tomorrow).reached,false)
  const reviewed=reduceLearning(learning,{type:'markReview',lessonId:'hello',outcome:'again',reviewedAt:tomorrow.toISOString(),activityDay:localDay(tomorrow),allowEarly:false})
  assert.deepEqual(summarizeDailyGoal(reviewed,tomorrow),{lesson:false,review:true,reached:true})
  const both=reduceLearning(reviewed,{type:'completeLesson',lessonId:'good',completedAt:tomorrow.toISOString(),activityDay:localDay(tomorrow)})
  assert.deepEqual(summarizeDailyGoal(both,tomorrow),{lesson:true,review:true,reached:true})
})
test('sample or photo records alone do not conflate AI matching with daily learning goal',()=>{
  for(const source of ['sample','photo'] as const){
    const progress={...defaultProgress(),practices:[{id:source,lessonId:'hello',score:99,source,completedAt:now.toISOString()}]}
    assert.equal(summarizeDailyGoal(progress,now).reached,false)
  }
  assert.equal(summarizeDailyGoal({...defaultProgress(),completedAt:{hello:'bad-date'}},now).reached,false)
})

test('an unlogged review timestamp is not considered a completed review',()=>{
  const progress={...defaultProgress(),reviews:{hello:{level:0 as const,dueDate:now.toISOString(),lastReviewedAt:now.toISOString(),reviewCount:0}}}
  assert.equal(summarizeDailyGoal(progress,now).reached,false)
})
