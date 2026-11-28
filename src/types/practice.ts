export type PracticeDifficulty = 'relaxed' | 'standard' | 'challenge'
export type RepeatGoal = 1 | 3 | 5

export interface PracticePreferences {
  mirror: boolean
  difficulty: PracticeDifficulty
  repeatGoal: RepeatGoal
}

export const PRACTICE_DIFFICULTIES: Record<PracticeDifficulty, {
  label: string
  description: string
  minimumScore: number
  holdDuration: number
}> = {
  relaxed: {
    label: '轻松跟练',
    description: '匹配达到 80 分，稳定保持约 1 秒',
    minimumScore: 80,
    holdDuration: 900,
  },
  standard: {
    label: '标准练习',
    description: '匹配达到 85 分，稳定保持约 1.5 秒',
    minimumScore: 85,
    holdDuration: 1500,
  },
  challenge: {
    label: '进阶挑战',
    description: '匹配达到 95 分，稳定保持约 2.5 秒',
    minimumScore: 95,
    holdDuration: 2400,
  },
}

export const DEFAULT_PRACTICE_PREFERENCES: PracticePreferences = {
  mirror: true,
  difficulty: 'standard',
  repeatGoal: 3,
}
