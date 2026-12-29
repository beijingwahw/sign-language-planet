import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { clearNoteDrafts } from '../lib/noteDrafts'
import { isReviewDue } from '../lib/review'
import type { ReviewResult } from '../lib/review'
import { localDay, readProgressSnapshot, saveProgress, STORAGE_KEY } from '../lib/storage'
import type { ProgressState } from '../lib/storage'
import { createProgressQueue, refreshProgressTransaction, startProgressTransaction, transactProgress } from '../lib/progressTransaction'
import type { LearningEvent } from '../lib/learningEngine'
import { useToday } from './useToday'
import { summarizePracticeEvidence } from '../lib/practiceEvidence'

function dateOffset(days: number, from: Date): Date {
  const date = new Date(from)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date
}

export function useLearningProgress() {
  const [initial] = useState(() => startProgressTransaction(readProgressSnapshot()))
  const [progress, setProgress] = useState(initial.progress)
  const currentRef = useRef(initial)
  const [enqueue] = useState(() => createProgressQueue(
    typeof navigator !== 'undefined' && navigator.locks
      ? (action) => navigator.locks.request(STORAGE_KEY, action)
      : undefined,
  ))
  const recordSequenceRef = useRef(0)
  const [persistenceError, setPersistenceError] = useState(false)
  const [persistenceConflict, setPersistenceConflict] = useState(false)
  const today = useToday()
  const dispatch = useCallback((event: LearningEvent | null) => {
    const run = (canWrite: boolean) => {
      const result = transactProgress(currentRef.current, event, { read:readProgressSnapshot, write:canWrite ? saveProgress : () => false })
      currentRef.current = result.state
      setProgress(result.state.progress)
      setPersistenceError(!result.persisted)
      setPersistenceConflict(result.state.conflict)
      if (event?.type === 'reset' && result.persisted) clearNoteDrafts()
      return result
    }
    return enqueue(() => run(true), () => run(false))
  }, [enqueue])
  const retryPersistence = useCallback(async () => (await dispatch(null)).persisted, [dispatch])
  useEffect(() => {
    const refresh = () => {
      const apply = () => {
        const next = refreshProgressTransaction(currentRef.current, readProgressSnapshot())
        currentRef.current = next
        setProgress(next.progress)
        setPersistenceConflict(next.conflict)
        if (next.conflict) setPersistenceError(true)
      }
      void enqueue(apply, apply)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [enqueue])
  const completeLesson = useCallback((lessonId: string) => {
    const completedAt = new Date().toISOString()
    dispatch({ type: 'completeLesson', lessonId, completedAt, activityDay: localDay() })
  }, [dispatch])
  const toggleFavorite = useCallback((lessonId: string) => dispatch({ type: 'toggleFavorite', lessonId }), [dispatch])
  const setLastLesson = useCallback((lessonId: string) => dispatch({ type: 'setLastLesson', lessonId }), [dispatch])
  const recordPractice = useCallback(async (lessonId: string, score: number, source: 'camera' | 'sample' | 'photo') => {
    const completedAt = new Date().toISOString()
    const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${++recordSequenceRef.current}`
    return (await dispatch({ type: 'recordPractice', record: { id, lessonId, score, completedAt, source }, activityDay: localDay(), completeLesson:source === 'camera' })).persisted
  }, [dispatch])
  const submitQuiz = useCallback((lessonId: string, answer: number) => {
    const answeredAt = new Date().toISOString()
    dispatch({ type: 'submitQuiz', lessonId, answer, answeredAt, activityDay: localDay() })
  }, [dispatch])
  const markReview = useCallback(async (lessonId: string, outcome: ReviewResult, allowEarly = false) => {
    const reviewedAt = new Date()
    const result = await dispatch({ type: 'markReview', lessonId, outcome, reviewedAt: reviewedAt.toISOString(), activityDay: localDay(reviewedAt), allowEarly })
    const entry = result.state.progress.reviews[lessonId]
    return entry && entry !== result.previous.reviews[lessonId] ? { entry, reviewedAt, persisted:result.persisted } : null
  }, [dispatch])
  const saveLessonNote = useCallback(async (lessonId: string, text: string, expectedUpdatedAt: string | null) => {
    return (await dispatch({ type: 'saveNote', lessonId, text, expectedUpdatedAt, updatedAt: new Date().toISOString() })).persisted
  }, [dispatch])
  const replaceProgress = useCallback(async (next: ProgressState, expectedSnapshot: string) => (await dispatch({ type: 'replace', progress: next, expectedSnapshot })).persisted, [dispatch])
  const setWeeklyGoal = useCallback((weeklyGoal: number) => dispatch({ type: 'setWeeklyGoal', weeklyGoal }), [dispatch])
  const resetProgress = useCallback(async (expectedSnapshot: string) => (await dispatch({ type: 'reset', expectedSnapshot })).persisted, [dispatch])
  const stats = useMemo(() => {
    const activeDays = new Set(progress.activityDates)
    const todayKey = localDay(today)
    let streak = 0
    const startOffset = activeDays.has(todayKey) ? 0 : -1
    while (activeDays.has(localDay(dateOffset(startOffset - streak, today)))) streak += 1
    const monday = new Date(today); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const weekCount = progress.activityDates.filter((date) => new Date(`${date}T12:00:00`) >= monday).length
    const practiceEvidence = summarizePracticeEvidence(progress.practices, todayKey)
    const reviewValues = Object.values(progress.reviews)
    return { streak, weekCount, ...practiceEvidence, todayLesson: Object.values(progress.completedAt).some((date) => localDay(new Date(date)) === todayKey), dueReviews: reviewValues.filter((entry) => isReviewDue(entry, today)).length, reviewCount: reviewValues.reduce((total, entry) => total + entry.reviewCount, 0) }
  }, [progress, today])
  return { progress, stats, persistenceError, persistenceConflict, retryPersistence, completeLesson, toggleFavorite, setLastLesson, recordPractice, submitQuiz, markReview, saveLessonNote, replaceProgress, setWeeklyGoal, resetProgress }
}
