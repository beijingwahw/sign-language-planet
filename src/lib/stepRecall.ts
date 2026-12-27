export type RecallRating = 'remembered' | 'again'

export interface StepRecallState {
  phase: 'recall' | 'revealed' | 'complete'
  stepIndex: number
  stepCount: number
  remembered: number
  again: number
}

export type StepRecallEvent = { type: 'reveal' } | { type: 'rate'; rating: RecallRating }

export function createStepRecall(stepCount: number): StepRecallState {
  const count = Number.isFinite(stepCount) ? Math.max(0, Math.floor(stepCount)) : 0
  return { phase: count > 0 ? 'recall' : 'complete', stepIndex: 0, stepCount: count, remembered: 0, again: 0 }
}

export function reduceStepRecall(state: StepRecallState, event: StepRecallEvent): StepRecallState {
  if (event.type === 'reveal') {
    return state.phase === 'recall' ? { ...state, phase: 'revealed' } : state
  }
  if (state.phase !== 'revealed' || (event.rating !== 'remembered' && event.rating !== 'again')) return state
  const nextIndex = state.stepIndex + 1
  return {
    ...state,
    phase: nextIndex >= state.stepCount ? 'complete' : 'recall',
    stepIndex: nextIndex,
    remembered: state.remembered + (event.rating === 'remembered' ? 1 : 0),
    again: state.again + (event.rating === 'again' ? 1 : 0),
  }
}
