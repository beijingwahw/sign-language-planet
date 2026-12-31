import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { captureNoteDraftSnapshot, clearNoteDrafts, noteDraftSnapshotMatches } from '../lib/noteDrafts'
import type { NoteDraftSnapshot } from '../lib/noteDrafts'
import { isReviewDue } from '../lib/review'
import type { ReviewResult } from '../lib/review'
import { localDay, readProgressSnapshot, saveProgress, STORAGE_KEY } from '../lib/storage'
import type { ProgressState } from '../lib/storage'
import { createProgressQueue, refreshProgressTransaction, startProgressTransaction, transactProgress } from '../lib/progressTransaction'
import type { LearningEvent } from '../lib/learningEngine'
import { useToday } from './useToday'
import { summarizePracticeEvidence } from '../lib/practiceEvidence'
import { summarizeActivityCalendar } from '../lib/activityCalendar'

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
  const dispatch = useCallback((event: LearningEvent | null, resetDrafts?: NoteDraftSnapshot) => {
    const run = (canWrite: boolean) => {
      const draftsConfirmed = event?.type !== 'reset' || (resetDrafts !== undefined && noteDraftSnapshotMatches(resetDrafts,captureNoteDraftSnapshot()))
      const result = transactProgress(currentRef.current, event, { read:readProgressSnapshot, write:canWrite && draftsConfirmed ? saveProgress : () => false })
      currentRef.current = result.state
      setProgress(result.state.progress)
      setPersistenceError(!result.persisted)
      setPersistenceConflict(result.state.conflict)
      const draftCleanup = event?.type === 'reset' && result.persisted && resetDrafts !== undefined
        ? clearNoteDrafts(resetDrafts) : null
      return { ...result, draftCleanup }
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
  const saveLessonNote = useCallback(async (lessonId: string, text: string, expectedUpdatedAt: string | null, expectedNoteText?: string | null) => {
    return (await dispatch({ type: 'saveNote', lessonId, text, expectedUpdatedAt, expectedNoteText, updatedAt: new Date().toISOString() })).persisted
  }, [dispatch])
  const replaceProgress = useCallback(async (next: ProgressState, expectedSnapshot: string) => (await dispatch({ type: 'replace', progress: next, expectedSnapshot })).persisted, [dispatch])
  const setWeeklyGoal = useCallback((weeklyGoal: number) => dispatch({ type: 'setWeeklyGoal', weeklyGoal }), [dispatch])
  const resetProgress = useCallback(async (expectedSnapshot: string, expectedDrafts: NoteDraftSnapshot) => {
    const result=await dispatch({ type: 'reset', expectedSnapshot }, expectedDrafts)
    return { progressCleared:result.persisted, draftCleanup:result.draftCleanup }
  }, [dispatch])
  const stats = useMemo(() => {
    const todayKey = localDay(today)
    const calendar = summarizeActivityCalendar(progress.activityDates,today)
    const practiceEvidence = summarizePracticeEvidence(progress.practices, todayKey)
    const reviewValues = Object.values(progress.reviews)
    return { calendar, streak:calendar.streak, weekCount:calendar.weekCount, ...practiceEvidence, todayLesson: Object.values(progress.completedAt).some((date) => localDay(new Date(date)) === todayKey), dueReviews: reviewValues.filter((entry) => isReviewDue(entry, today)).length, reviewCount: reviewValues.reduce((total, entry) => total + entry.reviewCount, 0) }
  }, [progress, today])
  return { progress, stats, today, persistenceError, persistenceConflict, retryPersistence, completeLesson, toggleFavorite, setLastLesson, recordPractice, submitQuiz, markReview, saveLessonNote, replaceProgress, setWeeklyGoal, resetProgress }
}
