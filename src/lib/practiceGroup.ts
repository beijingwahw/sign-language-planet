import type { PracticeAttempt } from '../types/coach.ts'

export interface GroupMatch {
  attempt: PracticeAttempt
  score: number
  persistence: 'pending' | 'saved' | 'unconfirmed'
}

// This is the currently displayed, ephemeral repetition group. Global learning
// history may be refreshed, restored, truncated or edited by another tab.
export function addGroupMatch(matches: readonly GroupMatch[], attempt: PracticeAttempt, score: number): readonly GroupMatch[] {
  if (attempt.kind !== 'camera' || !Number.isFinite(score) || matches.some((match) => match.attempt === attempt)) return matches
  return [...matches, { attempt, score: Math.max(0, Math.min(100, score)), persistence: 'pending' }]
}

export function settleGroupMatch(matches: readonly GroupMatch[], attempt: PracticeAttempt, saved: boolean): readonly GroupMatch[] {
  if (!matches.some((match) => match.attempt === attempt && match.persistence === 'pending')) return matches
  return matches.map((match) => match.attempt === attempt && match.persistence === 'pending'
    ? { ...match, persistence: saved ? 'saved' : 'unconfirmed' } : match)
}

export function summarizeGroup(matches: readonly GroupMatch[], repeatGoal: number) {
  const settled = matches.filter((match) => match.persistence !== 'pending').slice(-repeatGoal)
  return {
    scores: settled.map((match) => match.score),
    unconfirmedCount: settled.filter((match) => match.persistence === 'unconfirmed').length,
  }
}
