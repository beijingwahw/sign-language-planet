import { getLesson } from '../data/lessons.ts'
import { applyReviewOutcome, createReviewEntry } from './review.ts'
import type { ReviewResult } from './review.ts'
import { defaultProgress } from './storage.ts'
import type { PracticeRecord, ProgressState } from './storage.ts'

export type LearningEvent =
  | { type: 'completeLesson'; lessonId: string; completedAt: string; activityDay: string }
  | { type: 'toggleFavorite'; lessonId: string }
  | { type: 'setLastLesson'; lessonId: string }
  | { type: 'recordPractice'; record: PracticeRecord; activityDay: string }
  | { type: 'submitQuiz'; lessonId: string; answer: number; answeredAt: string; activityDay: string }
  | { type: 'markReview'; lessonId: string; outcome: ReviewResult; reviewedAt: string; activityDay: string; allowEarly: boolean }
  | { type: 'saveNote'; lessonId: string; text: string; updatedAt: string }
  | { type: 'setWeeklyGoal'; weeklyGoal: number }
  | { type: 'replace'; progress: ProgressState }
  | { type: 'reset' }

export function reduceLearning(current: ProgressState, event: LearningEvent): ProgressState {
  switch (event.type) {
    case 'completeLesson': {
      if (!getLesson(event.lessonId)) return current
      const alreadyCompleted = current.completed.includes(event.lessonId)
      return {
        ...current,
        completed: alreadyCompleted ? current.completed : [...current.completed, event.lessonId],
        completedAt: alreadyCompleted ? current.completedAt : { ...current.completedAt, [event.lessonId]: event.completedAt },
        reviews: current.reviews[event.lessonId]
          ? current.reviews
          : { ...current.reviews, [event.lessonId]: createReviewEntry(event.completedAt) },
        activityDates: alreadyCompleted ? current.activityDates : [...current.activityDates, event.activityDay],
        lastLessonId: event.lessonId,
      }
    }
    case 'toggleFavorite':
      if (!getLesson(event.lessonId)) return current
      return {
        ...current,
        favorites: current.favorites.includes(event.lessonId)
          ? current.favorites.filter((id) => id !== event.lessonId)
          : [...current.favorites, event.lessonId],
      }
    case 'setLastLesson':
      if (!getLesson(event.lessonId)) return current
      return current.lastLessonId === event.lessonId ? current : { ...current, lastLessonId: event.lessonId }
    case 'recordPractice':
      if (!getLesson(event.record.lessonId) || event.record.source === 'sample' || !Number.isFinite(event.record.score)) return current
      return {
        ...current,
        practices: [{ ...event.record, score: Math.max(0, Math.min(100, event.record.score)) }, ...current.practices].slice(0, 100),
        activityDates: [...current.activityDates, event.activityDay],
        lastLessonId: event.record.lessonId,
      }
    case 'submitQuiz': {
      const lesson = getLesson(event.lessonId)
      if (!lesson || !Number.isInteger(event.answer) || event.answer < 0 || event.answer >= lesson.quiz.options.length) return current
      const isCorrect = event.answer === lesson.quiz.correctIndex
      const previous = current.quizResults[event.lessonId]
      return {
        ...current,
        quizResults: {
          ...current.quizResults,
          [event.lessonId]: {
            attempts: Math.min(999, (previous?.attempts ?? 0) + 1),
            passed: previous?.passed === true || isCorrect,
            lastAnswer: event.answer,
            lastCorrect: isCorrect,
            answeredAt: event.answeredAt,
          },
        },
        reviews: isCorrect && !current.reviews[event.lessonId]
          ? { ...current.reviews, [event.lessonId]: createReviewEntry(event.answeredAt) }
          : current.reviews,
        activityDates: isCorrect && !previous?.passed ? [...current.activityDates, event.activityDay] : current.activityDates,
        lastLessonId: event.lessonId,
      }
    }
    case 'markReview': {
      const entry = current.reviews[event.lessonId]
      if (!entry) return current
      const next = applyReviewOutcome(entry, event.outcome, new Date(event.reviewedAt), event.allowEarly)
      if (!next) return current
      return {
        ...current,
        reviews: { ...current.reviews, [event.lessonId]: next },
        activityDates: [...current.activityDates, event.activityDay],
        lastLessonId: event.lessonId,
      }
    }
    case 'saveNote': {
      if (!getLesson(event.lessonId)) return current
      const normalized = event.text.trimEnd().slice(0, 1000)
      const notes = { ...current.notes }
      if (normalized.trim()) notes[event.lessonId] = { text: normalized, updatedAt: event.updatedAt }
      else delete notes[event.lessonId]
      return { ...current, notes }
    }
    case 'setWeeklyGoal': {
      if (!Number.isFinite(event.weeklyGoal)) return current
      return { ...current, weeklyGoal: Math.max(1, Math.min(14, Math.round(event.weeklyGoal))) }
    }
    case 'replace':
      return event.progress
    case 'reset':
      return defaultProgress()
  }
}
