import { localDay } from './activityCalendar.ts'
import { isReviewedToday } from './review.ts'
import type { ProgressState } from './storage.ts'

// The daily celebration recognizes meaningful learning without requiring
// camera/photo input or conflating self-report with validated signing.
export function summarizeDailyGoal(progress: Pick<ProgressState, 'completedAt' | 'reviews'>, now: Date) {
  const today = localDay(now)
  const lesson = Number.isFinite(now.getTime()) && Object.values(progress.completedAt)
    .some(date => Number.isFinite(Date.parse(date)) && localDay(new Date(date)) === today)
  const review = Number.isFinite(now.getTime()) && Object.values(progress.reviews)
    .some(entry => entry.reviewCount > 0 && isReviewedToday(entry.lastReviewedAt, now))
  return { lesson, review, reached: lesson || review }
}
