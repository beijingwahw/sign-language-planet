import { useCallback, useEffect, useMemo, useState } from 'react'
import { clearNoteDrafts } from '../lib/noteDrafts'
import { isReviewDue } from '../lib/review'
import type { ReviewResult } from '../lib/review'
import { loadProgress, localDay, saveProgress } from '../lib/storage'
import type { ProgressState } from '../lib/storage'
import { reduceLearning } from '../lib/learningEngine'
import type { LearningEvent } from '../lib/learningEngine'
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
  useEffect(() => { saveProgress(progress) }, [progress])
  const dispatch = useCallback((event: LearningEvent) => {
    setProgress((current) => reduceLearning(current, event))
  }, [])
  const completeLesson = useCallback((lessonId: string) => {
    const completedAt = new Date().toISOString()
    dispatch({ type: 'completeLesson', lessonId, completedAt, activityDay: localDay() })
  }, [dispatch])
  const toggleFavorite = useCallback((lessonId: string) => dispatch({ type: 'toggleFavorite', lessonId }), [dispatch])
  const setLastLesson = useCallback((lessonId: string) => dispatch({ type: 'setLastLesson', lessonId }), [dispatch])
  const recordPractice = useCallback((lessonId: string, score: number, source: 'camera' | 'sample' | 'photo') => {
    const completedAt = new Date().toISOString()
    const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${progress.practices.length}`
    dispatch({ type: 'recordPractice', record: { id, lessonId, score, completedAt, source }, activityDay: localDay() })
  }, [dispatch, progress.practices.length])
  const submitQuiz = useCallback((lessonId: string, answer: number) => {
    const answeredAt = new Date().toISOString()
    dispatch({ type: 'submitQuiz', lessonId, answer, answeredAt, activityDay: localDay() })
  }, [dispatch])
  const markReview = useCallback((lessonId: string, outcome: ReviewResult, allowEarly = false) => {
    const reviewedAt = new Date()
    dispatch({ type: 'markReview', lessonId, outcome, reviewedAt: reviewedAt.toISOString(), activityDay: localDay(reviewedAt), allowEarly })
  }, [dispatch])
  const saveLessonNote = useCallback((lessonId: string, text: string) => {
    dispatch({ type: 'saveNote', lessonId, text, updatedAt: new Date().toISOString() })
  }, [dispatch])
  const replaceProgress = useCallback((next: ProgressState) => dispatch({ type: 'replace', progress: next }), [dispatch])
  const setWeeklyGoal = useCallback((weeklyGoal: number) => dispatch({ type: 'setWeeklyGoal', weeklyGoal }), [dispatch])
  const resetProgress = useCallback(() => { clearNoteDrafts(); dispatch({ type: 'reset' }) }, [dispatch])
  const stats = useMemo(() => {
    const activeDays = new Set(progress.activityDates)
    const todayKey = localDay(today)
    let streak = 0
    const startOffset = activeDays.has(todayKey) ? 0 : -1
    while (activeDays.has(localDay(dateOffset(startOffset - streak, today)))) streak += 1
    const monday = new Date(today); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const weekCount = progress.activityDates.filter((date) => new Date(`${date}T12:00:00`) >= monday).length
    const todayPracticeCount = progress.practices.filter((record) => localDay(new Date(record.completedAt)) === todayKey).length
    const reviewValues = Object.values(progress.reviews)
    return { streak, weekCount, bestScore: progress.practices.reduce((best, record) => Math.max(best, record.score), 0), todayLesson: Object.values(progress.completedAt).some((date) => localDay(new Date(date)) === todayKey), todayPractice: todayPracticeCount > 0, dueReviews: reviewValues.filter((entry) => isReviewDue(entry, today)).length, reviewCount: reviewValues.reduce((total, entry) => total + entry.reviewCount, 0) }
  }, [progress, today])
  return { progress, stats, completeLesson, toggleFavorite, setLastLesson, recordPractice, submitQuiz, markReview, saveLessonNote, replaceProgress, setWeeklyGoal, resetProgress }
}
