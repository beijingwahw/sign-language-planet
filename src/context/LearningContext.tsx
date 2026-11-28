import type { ReactNode } from 'react'
import { useLearningProgress } from '../hooks/useLearningProgress'
import { LearningContext } from './learning-context'

export function LearningProvider({ children }: { children: ReactNode }) {
  const learning = useLearningProgress()
  return <LearningContext.Provider value={learning}>{children}</LearningContext.Provider>
}
