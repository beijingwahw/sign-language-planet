import { useCallback, useEffect, useMemo, useState } from 'react'
import { getLesson } from '../data/lessons'
import { clearNoteDrafts } from '../lib/noteDrafts'
import { applyReviewOutcome, createReviewEntry, isReviewDue } from '../lib/review'
import type { ReviewResult } from '../lib/review'
import { defaultProgress, loadProgress, localDay, saveProgress } from '../lib/storage'
import type { ProgressState } from '../lib/storage'
import { useToday } from './useToday'

function dateOffset(days: number, from: Date): Date {
  const date = new Date(from)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date
}

export function useLearningProgress() {
  const [progress, setProgress] = useState(loadProgress)
  const today = useToday()

  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  const completeLesson = useCallback((lessonId: string) => {
    const completedAt = new Date().toISOString()
    setProgress((current) => {
      const alreadyCompleted = current.completed.includes(lessonId)
      return {
        ...current,
        completed: alreadyCompleted ? current.completed : [...current.completed, lessonId],
        completedAt: alreadyCompleted
          ? current.completedAt
          : { ...current.completedAt, [lessonId]: completedAt },
        reviews: current.reviews[lessonId]
          ? current.reviews
          : { ...current.reviews, [lessonId]: createReviewEntry(completedAt) },
        activityDates: alreadyCompleted ? current.activityDates : [...current.activityDates, localDay()],
        lastLessonId: lessonId,
      }
    })
  }, [])

  const toggleFavorite = useCallback((lessonId: string) => {
    setProgress((current) => ({
      ...current,
      favorites: current.favorites.includes(lessonId)
        ? current.favorites.filter((id) => id !== lessonId)
        : [...current.favorites, lessonId],
    }))
  }, [])

  const setLastLesson = useCallback((lessonId: string) => {
    setProgress((current) => current.lastLessonId === lessonId
      ? current
      : { ...current, lastLessonId: lessonId })
  }, [])

  const recordPractice = useCallback((lessonId: string, score: number, source: 'camera' | 'sample' | 'photo') => {
    const completedAt = new Date().toISOString()
    setProgress((current) => ({
      ...current,
      practices: [{
        id: typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${current.practices.length}`,
        lessonId,
        score,
        completedAt,
        source,
      }, ...current.practices].slice(0, 100),
      activityDates: [...current.activityDates, localDay()],
      lastLessonId: lessonId,
    }))
  }, [])

  const submitQuiz = useCallback((lessonId: string, answer: number) => {
    const lesson = getLesson(lessonId)
    if (!lesson || !Number.isInteger(answer) || answer < 0 || answer >= lesson.quiz.options.length) return
    const isCorrect = answer === lesson.quiz.correctIndex
    const answeredAt = new Date().toISOString()
    setProgress((current) => {
      const previous = current.quizResults[lessonId]
      return {
        ...current,
        quizResults: {
          ...current.quizResults,
          [lessonId]: {
            attempts: Math.min(999, (previous?.attempts ?? 0) + 1),
            passed: previous?.passed === true || isCorrect,
            lastAnswer: answer,
            lastCorrect: isCorrect,
            answeredAt,
          },
        },
        reviews: isCorrect && !current.reviews[lessonId]
          ? { ...current.reviews, [lessonId]: createReviewEntry(answeredAt) }
          : current.reviews,
        activityDates: isCorrect && !previous?.passed
          ? [...current.activityDates, localDay()]
          : current.activityDates,
        lastLessonId: lessonId,
      }
    })
  }, [])

  const markReview = useCallback((lessonId: string, outcome: ReviewResult, allowEarly = false) => {
    const reviewedAt = new Date()
    setProgress((current) => {
      const entry = current.reviews[lessonId]
      if (!entry) return current
      const next = applyReviewOutcome(entry, outcome, reviewedAt, allowEarly)
      if (!next) return current
      return {
        ...current,
        reviews: { ...current.reviews, [lessonId]: next },
        activityDates: [...current.activityDates, localDay(reviewedAt)],
        lastLessonId: lessonId,
      }
    })
  }, [])

  const saveLessonNote = useCallback((lessonId: string, text: string) => {
    if (!getLesson(lessonId)) return
    const normalized = text.trimEnd().slice(0, 1000)
    const updatedAt = new Date().toISOString()
    setProgress((current) => {
      const notes = { ...current.notes }
      if (normalized.trim()) notes[lessonId] = { text: normalized, updatedAt }
      else delete notes[lessonId]
      return { ...current, notes }
    })
  }, [])

  const replaceProgress = useCallback((next: ProgressState) => {
    setProgress(next)
  }, [])

  const setWeeklyGoal = useCallback((weeklyGoal: number) => {
    setProgress((current) => ({ ...current, weeklyGoal }))
  }, [])

  const resetProgress = useCallback(() => {
    clearNoteDrafts()
    setProgress(defaultProgress())
  }, [])

  const stats = useMemo(() => {
    const activeDays = new Set(progress.activityDates)
    const todayKey = localDay(today)
    let streak = 0
    const startOffset = activeDays.has(todayKey) ? 0 : -1
    while (activeDays.has(localDay(dateOffset(startOffset - streak, today)))) streak += 1
    const monday = new Date(today)
    monday.setHours(0, 0, 0, 0)
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const weekCount = progress.activityDates.filter((date) => new Date(`${date}T12:00:00`) >= monday).length
    const todayPracticeCount = progress.practices.filter((record) => localDay(new Date(record.completedAt)) === todayKey).length
    const reviewValues = Object.values(progress.reviews)
    return {
      streak,
      weekCount,
      bestScore: progress.practices.reduce((best, record) => Math.max(best, record.score), 0),
      todayLesson: Object.values(progress.completedAt).some((date) => localDay(new Date(date)) === todayKey),
      todayPractice: todayPracticeCount > 0,
      dueReviews: reviewValues.filter((entry) => isReviewDue(entry, today)).length,
      reviewCount: reviewValues.reduce((total, entry) => total + entry.reviewCount, 0),
    }
  }, [progress, today])

  return {
    progress,
    stats,
    completeLesson,
    toggleFavorite,
    setLastLesson,
    recordPractice,
    submitQuiz,
    markReview,
    saveLessonNote,
    replaceProgress,
    setWeeklyGoal,
    resetProgress,
  }
}
