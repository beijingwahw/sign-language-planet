import type { CoachTarget } from '../types/coach'

export interface CoachSessionState {
  target: CoachTarget
  stableFrames: number
  stableSince: number | null
  motionComplete: boolean
  success: boolean
}

export function createCoachSession(target: CoachTarget): CoachSessionState {
  return {
    target,
    stableFrames: 0,
    stableSince: null,
    motionComplete: false,
    success: false,
  }
}

export function resetStability(session: CoachSessionState): CoachSessionState {
  return { ...session, stableFrames: 0, stableSince: null, success: false }
}

export function advanceStability(
  session: CoachSessionState,
  now: number,
  requiredFrames: number,
  requiredDuration: number,
): { session: CoachSessionState; progress: number; succeeded: boolean } {
  const previousStableSince = typeof session.stableSince === 'number' && Number.isFinite(session.stableSince)
    ? session.stableSince
    : null
  const safeNow = Number.isFinite(now) ? now : (previousStableSince ?? 0)
  const stableSince = previousStableSince ?? safeNow
  const stableFrames = Math.max(0, Number.isFinite(session.stableFrames) ? session.stableFrames : 0) + 1
  const stableDuration = Math.max(0, safeNow - stableSince)
  const safeFrames = Number.isFinite(requiredFrames) ? Math.max(1, requiredFrames) : 1
  const safeDuration = Number.isFinite(requiredDuration) ? Math.max(1, requiredDuration) : 1
  const progress = Math.max(0, Math.min(1, stableFrames / safeFrames, stableDuration / safeDuration))
  const succeeded = stableFrames >= safeFrames && stableDuration >= safeDuration
  const next = { ...session, stableFrames, stableSince, success: succeeded || session.success }
  return { session: next, progress, succeeded }
}


export interface WaveHistoryPoint {
  x: number
  y: number
  time: number
}

export interface ThumbHistoryPoint {
  extension: number
  time: number
}

export function appendRecentWavePoint(
  history: WaveHistoryPoint[],
  point: WaveHistoryPoint,
  maxAge = 4000,
): WaveHistoryPoint[] {
  return [...history, point].filter((item) => Number.isFinite(item.x) && Number.isFinite(item.y)
    && Number.isFinite(item.time) && point.time - item.time <= maxAge)
}

export function appendRecentThumbPoint(
  history: ThumbHistoryPoint[],
  point: ThumbHistoryPoint,
  maxAge = 5000,
): ThumbHistoryPoint[] {
  return [...history, point].filter((item) => Number.isFinite(item.extension)
    && Number.isFinite(item.time) && point.time - item.time <= maxAge)
}
