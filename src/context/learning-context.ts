import { createContext, useContext } from 'react'
import type { useLearningProgress } from '../hooks/useLearningProgress'

export const LearningContext = createContext<ReturnType<typeof useLearningProgress> | null>(null)

export function useLearning() {
  const learning = useContext(LearningContext)
  if (!learning) throw new Error('useLearning 必须在 LearningProvider 内使用')
  return learning
}
