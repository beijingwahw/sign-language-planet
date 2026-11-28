import { getLesson, LESSONS } from '../data/lessons'
import type { ProgressState } from './storage'

export type PathStepId = 'lesson' | 'quiz' | 'practice' | 'review'

export interface LearningStep {
  id: PathStepId
  title: string
  caption: string
  done: boolean
  current: boolean
}

export interface NextAction {
  lessonId: string
  kind: PathStepId
  title: string
  description: string
  to: string
  cta: string
}

const STEP_CONTENT: { id: PathStepId; title: string; caption: string }[] = [
  { id: 'lesson', title: '课程学习', caption: '看示范' },
  { id: 'quiz', title: '理解自测', caption: '验理解' },
  { id: 'practice', title: 'AI 练习', caption: '练手形' },
  { id: 'review', title: '复习巩固', caption: '记得牢' },
]

export function getLearningPath(progress: ProgressState): { steps: LearningStep[]; nextAction: NextAction } {
  const completedLessons = LESSONS.filter((lesson) => progress.completed.includes(lesson.id))
  const lessonDone = completedLessons.length > 0
  const quizDone = completedLessons.some((lesson) => progress.quizResults[lesson.id]?.passed)
  const cameraDone = completedLessons.some((lesson) => progress.practices.some((record) => record.lessonId === lesson.id && record.source === 'camera'))
  const reviewDone = Object.values(progress.reviews).some((entry) => entry.reviewCount > 0)
  const flags = [lessonDone, quizDone, cameraDone, reviewDone]
  const firstPending = flags.findIndex((done) => !done)
  const steps = STEP_CONTENT.map((step, index) => ({
    ...step,
    done: flags[index],
    current: index === firstPending,
  }))
  const nextLesson = LESSONS.find((lesson) => !progress.completed.includes(lesson.id))
  const lastLesson = getLesson(progress.lastLessonId) ?? nextLesson ?? LESSONS[0]
  let nextAction: NextAction

  if (!lessonDone) {
    const lesson = nextLesson ?? lastLesson
    nextAction = {
      lessonId: lesson.id,
      kind: 'lesson',
      title: `从「${lesson.title}」开始第一课`,
      description: '先看手形示范，再跟着步骤慢慢练习。',
      to: `/lesson/${lesson.id}`,
      cta: '开始学习',
    }
  } else if (!quizDone) {
    const lesson = completedLessons.find((item) => !progress.quizResults[item.id]?.passed) ?? lastLesson
    nextAction = {
      lessonId: lesson.id,
      kind: 'quiz',
      title: `完成「${lesson.title}」理解自测`,
      description: '课程已经学完，试着回答一道小题，看看自己是否理解。',
      to: `/lesson/${lesson.id}#quiz`,
      cta: '去完成自测',
    }
  } else if (!cameraDone) {
    const lesson = completedLessons.find((item) => !progress.practices.some((record) => record.lessonId === item.id && record.source === 'camera')) ?? lastLesson
    nextAction = {
      lessonId: lesson.id,
      kind: 'practice',
      title: `用 AI 检查「${lesson.title}」的手形`,
      description: '跟着示范做一次，让关键点反馈帮你发现动作细节。',
      to: `/practice?lesson=${lesson.id}`,
      cta: '去 AI 练习',
    }
  } else if (!reviewDone) {
    nextAction = {
      lessonId: lastLesson.id,
      kind: 'review',
      title: '按复习计划，再巩固一次',
      description: '你的学习记录已经生成复习计划，按自己的节奏温故知新。',
      to: '/review',
      cta: '查看复习计划',
    }
  } else if (nextLesson) {
    nextAction = {
      lessonId: nextLesson.id,
      kind: 'lesson',
      title: `继续学习「${nextLesson.title}」`,
      description: '手形、理解和练习都在进步，试试下一个表达。',
      to: `/lesson/${nextLesson.id}`,
      cta: '学习新课',
    }
  } else {
    nextAction = {
      lessonId: lastLesson.id,
      kind: 'review',
      title: '自由复习，保持表达自信',
      description: '课程已学习完毕，可以随时回来巩固手形和动作。',
      to: '/review',
      cta: '温故知新',
    }
  }

  return { steps, nextAction }
}
