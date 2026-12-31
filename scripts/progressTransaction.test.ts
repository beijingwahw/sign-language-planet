import assert from 'node:assert/strict'
import test from 'node:test'
import { createProgressQueue, refreshProgressTransaction, startProgressTransaction, transactProgress } from '../src/lib/progressTransaction.ts'
import { defaultProgress } from '../src/lib/storage.ts'
import type { ProgressState } from '../src/lib/storage.ts'

function fixture() {
  let raw: string | null=null
  let fail=false
  let writes=0
  return { read:()=>({raw, progress:raw===null ? defaultProgress() : JSON.parse(raw) as ProgressState}),write:(progress:ProgressState)=>{if(fail)return false; raw=JSON.stringify(progress);writes++;return true},fail:(value:boolean)=>{fail=value},writes:()=>writes }
}
const note = {type:'saveNote' as const,lessonId:'hello',text:'notes',updatedAt:'2026-12-28T10:00:00Z',expectedUpdatedAt:null}

test('stale tab edits rebase onto newest durable snapshot; reset cannot resurrect prior data', () => {
  const io=fixture()
  let a=startProgressTransaction(io.read())
  let b=startProgressTransaction(io.read())
  a=transactProgress(a,note,io).state
  b=transactProgress(b,{type:'setWeeklyGoal',weeklyGoal:8},io).state
  assert.equal(io.read().progress.notes.hello.text,'notes')
  assert.equal(io.read().progress.weeklyGoal,8)
  a=transactProgress(a,{type:'reset'},io).state
  b=transactProgress(b,{type:'toggleFavorite',lessonId:'love'},io).state
  assert.equal(io.read().progress.notes.hello,undefined)
  assert.deepEqual(io.read().progress.favorites,['love'])
  const count=io.writes()
  a=refreshProgressTransaction(a,io.read())
  assert.equal(io.writes(),count)
  assert.equal(a.progress.notes.hello,undefined)
})

test('pending in-session actions do not overwrite another tab after a failed write', () => {
  const io=fixture()
  let a=startProgressTransaction(io.read())
  let b=startProgressTransaction(io.read())
  io.fail(true)
  const failed=transactProgress(a,{type:'toggleFavorite',lessonId:'hello'},io)
  assert.equal(failed.state.pending,true)
  io.fail(false)
  b=transactProgress(b,note,io).state
  a=refreshProgressTransaction(failed.state,io.read())
  assert.equal(a.conflict,true)
  assert.deepEqual(a.progress.favorites,['hello'])
  const retry=transactProgress(a,null,io)
  assert.equal(retry.persisted,false)
  assert.equal(io.read().progress.notes.hello.text,'notes')
  assert.deepEqual(io.read().progress.favorites,[])
  assert.equal(b.progress.notes.hello.text,'notes')
})

test('stale note base cannot overwrite the newer note even when unrelated fields can rebase', () => {
  const io=fixture()
  const a=startProgressTransaction(io.read())
  const b=startProgressTransaction(io.read())
  transactProgress(a,note,io)
  const result=transactProgress(b,{...note,text:'stale'},io)
  assert.equal(result.persisted,false)
  assert.equal(io.read().progress.notes.hello.text,'notes')
})

test('two per-tab queues sharing a lock serialize the read-reduce-write actions', async () => {
  const io=fixture()
  const shared=createProgressQueue()
  const aQueue=createProgressQueue(shared)
  const bQueue=createProgressQueue(shared)
  let a=startProgressTransaction(io.read())
  let b=startProgressTransaction(io.read())
  await Promise.all([
    aQueue(()=>{a=transactProgress(a,note,io).state}),
    bQueue(()=>{b=transactProgress(b,{type:'setWeeklyGoal',weeklyGoal:8},io).state}),
  ])
  assert.equal(io.read().progress.notes.hello.text,'notes')
  assert.equal(io.read().progress.weeklyGoal,8)
})

test('camera completion and score belong to one transaction; photo never completes a lesson', () => {
  const io=fixture()
  const a=startProgressTransaction(io.read())
  const score={id:'p',lessonId:'hello',completedAt:'2026-12-28T10:00:00Z',score:90,source:'camera' as const}
  const result=transactProgress(a,{type:'recordPractice',record:score,activityDay:'2026-12-28',completeLesson:true},io)
  assert.equal(result.persisted,true)
  assert.deepEqual(io.read().progress.completed,['hello'])
  assert.ok(io.read().progress.reviews.hello)
  assert.deepEqual(io.read().progress.activityDates,['2026-12-28','2026-12-28'])
  const photo=transactProgress(result.state,{type:'recordPractice',record:{...score,id:'q',lessonId:'love',source:'photo'},activityDay:'2026-12-28',completeLesson:true},io)
  assert.equal(photo.state.progress.completed.includes('love'),false)
})

test('a rejected Web Lock uses an explicit no-write recovery instead of bypassing the lock', async () => {
  const io=fixture()
  const state=startProgressTransaction(io.read())
  const queue=createProgressQueue(async () => { throw new Error('lock unavailable') })
  const result=await queue(()=>transactProgress(state,note,io),()=>transactProgress(state,note,{read:io.read,write:()=>false}))
  assert.equal(result.persisted,false)
  assert.equal(io.writes(),0)
  assert.equal(io.read().progress.notes.hello,undefined)
})

test('destructive confirmation cannot overwrite a learner snapshot changed after preview', () => {
  const io=fixture()
  const a=startProgressTransaction(io.read())
  const b=startProgressTransaction(io.read())
  const expectedSnapshot=JSON.stringify(b.progress)
  transactProgress(a,note,io)
  const restore=transactProgress(b,{type:'replace',progress:defaultProgress(),expectedSnapshot},io)
  assert.equal(restore.persisted,false)
  const reset=transactProgress(restore.state,{type:'reset',expectedSnapshot},io)
  assert.equal(reset.persisted,false)
  assert.equal(io.read().progress.notes.hello.text,'notes')
  assert.equal(transactProgress(reset.state,{type:'reset',expectedSnapshot:JSON.stringify(reset.state.progress)},io).persisted,true)
})

test('a note delete preview remains bound to the original text and timestamp', () => {
  const io=fixture()
  const a=transactProgress(startProgressTransaction(io.read()),note,io).state
  const identity={expectedUpdatedAt:note.updatedAt,expectedNoteText:note.text}
  // Another tab edits the note, even reusing the same timestamp. The open
  // delete preview must not pick up the new identity on storage refresh.
  const b=transactProgress(a,{...note,text:'new note',...identity},io).state
  const staleDelete=transactProgress(b,{type:'saveNote',lessonId:'hello',text:'',updatedAt:'2026-12-28T11:00:00Z',...identity},io)
  assert.equal(staleDelete.persisted,false)
  assert.equal(io.read().progress.notes.hello.text,'new note')
  const accepted=transactProgress(staleDelete.state,{type:'saveNote',lessonId:'hello',text:'',updatedAt:'2026-12-28T11:00:00Z',expectedUpdatedAt:note.updatedAt,expectedNoteText:'new note'},io)
  assert.equal(accepted.persisted,true)
  assert.equal(io.read().progress.notes.hello,undefined)
})
