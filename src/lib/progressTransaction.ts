import { commitLearningEvent } from './learningEngine.ts'
import type { LearningEvent } from './learningEngine.ts'
import { defaultProgress } from './storage.ts'
import type { ProgressSnapshot, ProgressState } from './storage.ts'

export interface ProgressTransactionState {
  progress: ProgressState
  baseline: string | null | undefined
  pending: boolean
  conflict: boolean
}

interface ProgressIO {
  read(): ProgressSnapshot | null
  write(progress: ProgressState): boolean
}

export function startProgressTransaction(snapshot: ProgressSnapshot | null): ProgressTransactionState {
  return { progress:snapshot?.progress ?? defaultProgress(), baseline:snapshot?.raw, pending:false, conflict:false }
}

export function refreshProgressTransaction(state: ProgressTransactionState, snapshot: ProgressSnapshot | null): ProgressTransactionState {
  if (!snapshot || state.baseline === snapshot.raw) return state
  if (state.pending) return { ...state, conflict:true }
  return startProgressTransaction(snapshot)
}

export function transactProgress(
  current: ProgressTransactionState,
  event: LearningEvent | null,
  io: ProgressIO,
): { state: ProgressTransactionState; persisted: boolean; previous: ProgressState } {
  const latest=io.read()
  const state=refreshProgressTransaction(current,latest)
  const previous=state.progress
  if ((event?.type === 'replace' || event?.type === 'reset') && event.expectedSnapshot !== undefined
    && event.expectedSnapshot !== JSON.stringify(previous)) return { state, persisted:false, previous }
  if (event?.type === 'saveNote' && (
    (event.expectedUpdatedAt !== undefined && event.expectedUpdatedAt !== (state.progress.notes[event.lessonId]?.updatedAt ?? null))
    || (event.expectedNoteText !== undefined && event.expectedNoteText !== (state.progress.notes[event.lessonId]?.text ?? null))
  )) {
    return { state, persisted:false, previous }
  }

  // Never replay an unsaved snapshot across another tab's reset/replace/edit.
  // Keep it in the session so a learner can export it before reloading.
  const mayWrite=latest !== null && !state.conflict
  const persist=(next: ProgressState) => mayWrite && io.write(next) && io.read()?.raw === JSON.stringify(next)
  if (!event) {
    const persisted=persist(previous)
    return { state: persisted ? startProgressTransaction({raw:JSON.stringify(previous),progress:previous}) : state, persisted, previous }
  }
  const result=commitLearningEvent(previous,event,persist)
  if (result.persisted) return { state:startProgressTransaction({raw:JSON.stringify(result.progress),progress:result.progress}), persisted:true, previous }
  const pending=state.pending || result.progress !== previous
  const actual=io.read()
  const conflict=state.conflict || Boolean(latest && actual && latest.raw !== actual.raw)
  return { state:{...state,progress:result.progress,pending,conflict}, persisted:false, previous }
}

// Per-tab FIFO is independent of Web Locks support. Where supported, same-origin
// tabs serialize the entire read/reduce/write/verify transaction.
export function createProgressQueue(lock?: <T>(action: () => T) => Promise<T>) {
  let tail: Promise<unknown> = Promise.resolve()
  return function enqueue<T>(action: () => T, lockUnavailable?: () => T): Promise<T> {
    const task=tail.then(async () => {
      if (!lock) return action()
      let invoked=false
      try {
        return await lock(() => { invoked=true; return action() })
      } catch (error) {
        // A denied/unavailable lock cannot authorize an unlocked write.
        if (!invoked && lockUnavailable) return lockUnavailable()
        throw error
      }
    })
    tail=task.catch(()=>undefined)
    return task
  }
}
