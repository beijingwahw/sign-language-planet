export type ReviewResult = 'again' | 'remembered'
export type ReviewLevel = 0 | 1 | 2 | 3 | 4

export interface ReviewEntry {
  level: ReviewLevel
  dueDate: string
  lastReviewedAt?: string
  lastResult?: ReviewResult
  reviewCount: number
}

export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const
export const REVIEW_LEVELS = ['初次学习', '开始熟悉', '持续巩固', '较为熟悉', '长期保持'] as const

function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(from: string, days: number): string {
  const date = new Date(from)
  date.setDate(date.getDate() + days)
  return date.toISOString()
}

export function createReviewEntry(learnedAt: string): ReviewEntry {
  return {
    level: 0,
    dueDate: addDays(learnedAt, REVIEW_INTERVALS[0]),
    reviewCount: 0,
  }
}

export function isReviewedToday(lastReviewedAt: string | undefined, now: Date): boolean {
  return Boolean(lastReviewedAt && Number.isFinite(Date.parse(lastReviewedAt)) && dateKey(new Date(lastReviewedAt)) === dateKey(now))
}

export function isReviewDue(entry: ReviewEntry, now: Date): boolean {
  return Number.isFinite(Date.parse(entry.dueDate))
    && Number.isFinite(now.getTime())
    && dateKey(new Date(entry.dueDate)) <= dateKey(now)
    && !isReviewedToday(entry.lastReviewedAt, now)
}

export function applyReviewOutcome(
  entry: ReviewEntry,
  outcome: 'again' | 'remembered',
  now: Date,
  allowEarly = false,
): ReviewEntry | null {
  if (!Number.isFinite(now.getTime()) || !Number.isFinite(Date.parse(entry.dueDate))) return null
  if (isReviewedToday(entry.lastReviewedAt, now)) return null
  if (!allowEarly && !isReviewDue(entry, now)) return null
  const level = (outcome === 'again' ? 0 : Math.min(4, entry.level + 1)) as ReviewLevel
  return {
    level,
    dueDate: addDays(now.toISOString(), REVIEW_INTERVALS[level]),
    lastReviewedAt: now.toISOString(),
    lastResult: outcome,
    reviewCount: entry.reviewCount + 1,
  }
}

export function formatDueDate(dueDate: string, now: Date): string {
  const due = new Date(dueDate)
  due.setHours(0, 0, 0, 0)
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const difference = Math.round((due.getTime() - today.getTime()) / 86400000)
  if (difference < 0) return '已逾期'
  if (difference === 0) return '今天'
  if (difference === 1) return '明天'
  if (difference <= 7) return `${difference}天后`
  return `${due.getMonth() + 1}月${due.getDate()}日`
}
