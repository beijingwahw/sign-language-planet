import { isCalendarDay } from './activityCalendar.ts'
export { localDay } from './activityCalendar.ts'
import { DEFAULT_WEEKLY_GOAL, normalizeWeeklyGoal } from './weeklyGoal.ts'
import { LESSONS } from '../data/lessons.ts'
import { createReviewEntry } from './review.ts'
import type { ReviewEntry, ReviewLevel } from './review.ts'

export interface PracticeRecord {
  id: string
  lessonId: string
  score: number
  completedAt: string
  source: 'camera' | 'sample' | 'photo'
}

export interface QuizResult {
  attempts: number
  passed: boolean
  lastAnswer: number
  lastCorrect: boolean
  answeredAt: string
}

export interface LessonNote {
  text: string
  updatedAt: string
}

export interface ProgressState {
  completed: string[]
  completedAt: Record<string, string>
  favorites: string[]
  practices: PracticeRecord[]
  quizResults: Record<string, QuizResult>
  reviews: Record<string, ReviewEntry>
  notes: Record<string, LessonNote>
  activityDates: string[]
  lastLessonId: string
  weeklyGoal: number
}

export const STORAGE_KEY = 'sign-language-planet.progress.v1'
export const MAX_ACTIVITY_EVENTS = 500
export const MAX_PRACTICE_RECORDS = 100

// Activity dates represent individual learning events, not a set of days.
// Apply the existing storage retention limit at the moment an event is added.
export function appendActivityDay(dates: readonly string[], day: string): string[] {
  return (isCalendarDay(day) ? [...dates, day] : [...dates]).slice(-MAX_ACTIVITY_EVENTS)
}

export function defaultProgress(): ProgressState {
  return {
    completed: [],
    completedAt: {},
    favorites: [],
    practices: [],
    quizResults: {},
    reviews: {},
    notes: {},
    activityDates: [],
    lastLessonId: 'hello',
    weeklyGoal: DEFAULT_WEEKLY_GOAL,
  }
}

function loadCompletedAt(input: unknown, completed: string[]): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const validIds = new Set(completed)
  return Object.fromEntries(Object.entries(input).filter(([lessonId, date]) =>
    validIds.has(lessonId) && typeof date === 'string' && Number.isFinite(Date.parse(date))))
}

function loadQuizResults(input: unknown, lessonIds: Set<string>): Record<string, QuizResult> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const entries = Object.entries(input).flatMap(([lessonId, result]) => {
    const lesson = LESSONS.find((item) => item.id === lessonId)
    if (!lesson || !lessonIds.has(lessonId) || !result || typeof result !== 'object') return []
    const item = result as Partial<QuizResult>
    if (typeof item.attempts !== 'number' || !Number.isInteger(item.attempts) || item.attempts < 1
      || typeof item.lastAnswer !== 'number' || !Number.isInteger(item.lastAnswer)
      || item.lastAnswer < 0 || item.lastAnswer >= lesson.quiz.options.length
      || typeof item.passed !== 'boolean' || typeof item.lastCorrect !== 'boolean'
      || typeof item.answeredAt !== 'string' || !Number.isFinite(Date.parse(item.answeredAt))) return []
    return [[lessonId, {
      attempts: Math.min(999, item.attempts),
      passed: item.passed,
      lastAnswer: item.lastAnswer,
      lastCorrect: item.lastCorrect,
      answeredAt: item.answeredAt,
    }]] as const
  })
  return Object.fromEntries(entries)
}

function loadReviews(
  input: unknown,
  lessonIds: Set<string>,
  completedAt: Record<string, string>,
  quizResults: Record<string, QuizResult>,
): Record<string, ReviewEntry> {
  const reviews: Record<string, ReviewEntry> = {}
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    for (const [lessonId, entry] of Object.entries(input)) {
      if (!lessonIds.has(lessonId) || !entry || typeof entry !== 'object') continue
      const item = entry as Partial<ReviewEntry>
      if (typeof item.level !== 'number' || !Number.isInteger(item.level) || item.level < 0 || item.level > 4
        || typeof item.dueDate !== 'string' || !Number.isFinite(Date.parse(item.dueDate))
        || typeof item.reviewCount !== 'number' || !Number.isInteger(item.reviewCount) || item.reviewCount < 0
        || (item.lastReviewedAt !== undefined && (typeof item.lastReviewedAt !== 'string' || !Number.isFinite(Date.parse(item.lastReviewedAt))))
        || (item.lastResult !== undefined && item.lastResult !== 'again' && item.lastResult !== 'remembered')) continue
      reviews[lessonId] = {
        level: item.level as ReviewLevel,
        dueDate: item.dueDate,
        lastReviewedAt: item.lastReviewedAt,
        lastResult: item.lastResult,
        reviewCount: Math.min(999, item.reviewCount),
      }
    }
  }

  const sourceDates = new Map<string, string>()
  const addSource = (lessonId: string, date: string) => {
    const previous = sourceDates.get(lessonId)
    if (!previous || Date.parse(date) < Date.parse(previous)) sourceDates.set(lessonId, date)
  }
  for (const [lessonId, date] of Object.entries(completedAt)) addSource(lessonId, date)
  for (const [lessonId, result] of Object.entries(quizResults)) {
    if (result.passed) addSource(lessonId, result.answeredAt)
  }
  for (const [lessonId, learnedAt] of sourceDates) {
    if (!reviews[lessonId]) reviews[lessonId] = createReviewEntry(learnedAt)
  }
  return reviews
}

function loadNotes(input: unknown, lessonIds: Set<string>): Record<string, LessonNote> {
  const notes: Record<string, LessonNote> = {}
  if (!input || typeof input !== 'object' || Array.isArray(input)) return notes
  for (const [lessonId, note] of Object.entries(input)) {
    if (!lessonIds.has(lessonId) || !note || typeof note !== 'object') continue
    const item = note as Partial<LessonNote>
    if (typeof item.text !== 'string' || !item.text.trim() || item.text.length > 1000
      || typeof item.updatedAt !== 'string' || !Number.isFinite(Date.parse(item.updatedAt))) continue
    notes[lessonId] = { text: item.text, updatedAt: item.updatedAt }
  }
  return notes
}

export function normalizeProgress(input: unknown): ProgressState {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('学习记录格式不正确')
  }
  const value = input as Partial<ProgressState>
  const lessonIds = new Set(LESSONS.map((lesson) => lesson.id))
  const validIds = (input: unknown) => Array.isArray(input)
    ? [...new Set(input.filter((id): id is string => typeof id === 'string' && lessonIds.has(id)))]
    : []
  const completed = validIds(value.completed)
  const practices = Array.isArray(value.practices)
    ? value.practices.filter((record): record is PracticeRecord => {
        if (!record || typeof record !== 'object') return false
        const item = record as Partial<PracticeRecord>
        return typeof item.id === 'string'
          && typeof item.lessonId === 'string' && lessonIds.has(item.lessonId)
          && typeof item.score === 'number' && Number.isFinite(item.score)
          && typeof item.completedAt === 'string' && Number.isFinite(Date.parse(item.completedAt))
          && (item.source === 'camera' || item.source === 'sample' || item.source === 'photo')
      }).map((record) => ({ ...record, score: Math.max(0, Math.min(100, record.score)) })).slice(0, MAX_PRACTICE_RECORDS)
    : []
  const completedAt = loadCompletedAt(value.completedAt, completed)
  const quizResults = loadQuizResults(value.quizResults, lessonIds)
  return {
    completed,
    completedAt,
    favorites: validIds(value.favorites),
    practices,
    quizResults,
    reviews: loadReviews(value.reviews, lessonIds, completedAt, quizResults),
    notes: loadNotes(value.notes, lessonIds),
    activityDates: Array.isArray(value.activityDates)
      ? value.activityDates.filter(isCalendarDay).slice(-MAX_ACTIVITY_EVENTS)
      : [],
    lastLessonId: typeof value.lastLessonId === 'string' && lessonIds.has(value.lastLessonId)
      ? value.lastLessonId
      : 'hello',
    weeklyGoal: normalizeWeeklyGoal(value.weeklyGoal),
  }
}

export interface ProgressSnapshot {
  raw: string | null
  progress: ProgressState
}

export function readProgressSnapshot(): ProgressSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return { raw, progress: raw === null ? defaultProgress() : normalizeProgress(JSON.parse(raw)) }
  } catch {
    return null
  }
}

export function loadProgress(): ProgressState {
  return readProgressSnapshot()?.progress ?? defaultProgress()
}

export function saveProgress(progress: ProgressState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}
