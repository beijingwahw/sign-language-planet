export const MIN_WEEKLY_GOAL = 1
export const MAX_WEEKLY_GOAL = 14
export const DEFAULT_WEEKLY_GOAL = 4

export function normalizeWeeklyGoal(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(MIN_WEEKLY_GOAL, Math.min(MAX_WEEKLY_GOAL, Math.round(value))) : DEFAULT_WEEKLY_GOAL
}

const labels: Readonly<Record<number,string>> = {
  2:'轻松一点', 4:'保持节奏', 6:'积极练习', 8:'挑战自己',
}

export const WEEKLY_GOAL_OPTIONS = Array.from({length:MAX_WEEKLY_GOAL-MIN_WEEKLY_GOAL+1},(_,i)=>{
  const value=i+MIN_WEEKLY_GOAL
  return {value,label:labels[value] ? `${labels[value]} · ${value} 次` : `${value} 次`}
})

export function describeWeeklyGoalTransition(current: number, incoming: number): string {
  return `每周目标：当前 ${current} 次 → 备份 ${incoming} 次`
}
