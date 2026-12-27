import type { CoachFeedback } from '../types/coach.ts'
import { localDay } from './storage.ts'
import type { PracticeRecord } from './storage.ts'

export function practiceRecordSource(
  feedback: Pick<CoachFeedback, 'source' | 'status' | 'score'> | null,
  imageKind: 'official' | 'photo',
): 'camera' | 'photo' | null {
  if (feedback?.status !== 'success' || feedback.score === null || !Number.isFinite(feedback.score)) return null
  if (feedback.source === 'camera') return 'camera'
  // Official examples demonstrate the model, not the learner's performance.
  return imageKind === 'photo' ? 'photo' : null
}

export function summarizePracticeEvidence(records: readonly PracticeRecord[], todayKey: string) {
  const camera = records.filter((record) => record.source === 'camera')
  return {
    cameraCount: camera.length,
    bestScore: camera.reduce((best, record) => Math.max(best, record.score), 0),
    todayPractice: records.some((record) => record.source !== 'sample' && localDay(new Date(record.completedAt)) === todayKey),
  }
}

// Run the reading-state release before the cleanup may invalidate the request.
// A late result must not release the next request's loading state.
export function settlePhotoRead(requestId: number, currentRequestId: number, release: () => void, cleanup?: () => void): boolean {
  if (requestId !== currentRequestId) return false
  release()
  cleanup?.()
  return true
}
