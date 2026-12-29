import assert from 'node:assert/strict'
import test from 'node:test'
import { commitLearningEvent } from '../src/lib/learningEngine.ts'
import { defaultProgress, loadProgress, saveProgress } from '../src/lib/storage.ts'
import { readNoteDraft, writeNoteDraft, removeNoteDraft } from '../src/lib/noteDrafts.ts'

test('rejected note save keeps durable note, editable draft and current snapshot until retry succeeds', () => {
  const data = new Map<string, string>()
  let rejectProgress = false
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (rejectProgress && key === 'sign-language-planet.progress.v1') throw new Error('quota')
      data.set(key, value)
    },
    removeItem: (key: string) => data.delete(key),
  } })
  try {
    const base = { ...defaultProgress(), notes: { hello: { text: 'old', updatedAt: '2026-12-01T10:00:00Z' } } }
    assert.equal(saveProgress(base), true)
    assert.equal(writeNoteDraft('hello', 'new', base.notes.hello.updatedAt), true)
    rejectProgress = true
    const event = { type: 'saveNote' as const, lessonId: 'hello', text: 'new', updatedAt: '2026-12-02T10:00:00Z' }
    const failed = commitLearningEvent(base, event, saveProgress)
    assert.equal(failed.persisted, false)
    assert.strictEqual(failed.progress, base)
    assert.equal(loadProgress().notes.hello.text, 'old')
    assert.equal(readNoteDraft('hello', base.notes.hello.updatedAt), 'new')
    rejectProgress = false
    const recovered = commitLearningEvent(failed.progress, event, saveProgress)
    assert.equal(recovered.persisted, true)
    assert.equal(loadProgress().notes.hello.text, 'new')
    removeNoteDraft('hello')
    assert.equal(readNoteDraft('hello', recovered.progress.notes.hello.updatedAt), null)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('failed restore and reset retain current snapshot; successful retry applies exact replacement', () => {
  const base = { ...defaultProgress(), favorites: ['hello'] }
  const candidate = { ...defaultProgress(), favorites: ['love'] }
  const failed = commitLearningEvent(base, { type: 'replace', progress: candidate }, () => false)
  assert.deepEqual(failed, { progress: base, persisted: false })
  assert.strictEqual(commitLearningEvent(base, { type: 'reset' }, () => false).progress, base)
  const recovered = commitLearningEvent(base, { type: 'replace', progress: candidate }, (snapshot) => {
    assert.strictEqual(snapshot, candidate)
    return true
  })
  assert.deepEqual(recovered, { progress: candidate, persisted: true })
})

test('ordinary activity remains available in-session when storage is unavailable', () => {
  const base = defaultProgress()
  const failed = commitLearningEvent(base, { type: 'toggleFavorite', lessonId: 'hello' }, () => false)
  assert.equal(failed.persisted, false)
  assert.deepEqual(failed.progress.favorites, ['hello'])
})

test('a stale draft editor cannot overwrite or remove another tab’s draft; changed base stays recoverable', async () => {
  const {readRecoverableNoteDraft}=await import('../src/lib/noteDrafts.ts')
  const data=new Map<string,string>()
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>data.set(key,value),removeItem:(key:string)=>data.delete(key),
  }})
  try {
    const base='2026-12-27T10:00:00Z'
    assert.equal(writeNoteDraft('hello','first',base,null),true)
    const first=readRecoverableNoteDraft('hello')
    assert.equal(writeNoteDraft('hello','other tab',base,first),true)
    assert.equal(writeNoteDraft('hello','stale tab',base,first),false)
    assert.equal(removeNoteDraft('hello',first),false)
    assert.equal(readNoteDraft('hello','2026-12-28T10:00:00Z'),null)
    assert.deepEqual(readRecoverableNoteDraft('hello'),{text:'other tab',baseUpdatedAt:base})
  } finally {
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})
