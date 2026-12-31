import type { CoachFeedback } from '../types/coach.ts'

export type RecordStatus = 'pending' | 'saved' | 'session' | null

export interface CoachAnnouncement {
  text: string
  immediate: boolean
}

// Real-time numeric measurements remain available in the ordinary feedback
// panel. Announce actionable state changes, not score/hold updates at frame rate.
export function describeCoachAnnouncement(
  feedback: CoachFeedback | null,
  fallbackTitle: string,
  fallbackDetail: string,
  recordStatus: RecordStatus,
  personalPhoto: boolean,
): CoachAnnouncement {
  if (!feedback) return { text: `${fallbackTitle}。${fallbackDetail}`, immediate: true }
  if (feedback.source === 'sample') {
    const receipt = personalPhoto && feedback.status === 'success'
      ? recordStatus === 'saved' ? '照片匹配结果已保存。' : recordStatus === 'session' ? '保存尚未确认。' : '正在记录。'
      : ''
    return { text: `${feedback.title}。${feedback.detail}。${receipt}`, immediate: true }
  }
  if (feedback.status === 'success') {
    const receipt = recordStatus === 'saved' ? '本次匹配结果已保存。' : recordStatus === 'session' ? '本次保存尚未确认。' : '正在记录本次匹配结果。'
    return { text: `本次基础手形匹配完成。${receipt}`, immediate: true }
  }
  const detail = feedback.status === 'hold'
    ? '保持当前手形，等待完成提示。'
    : feedback.status === 'adjust' && feedback.observation === 'observable' && feedback.evaluation?.matched
      ? '当前手形接近目标，尝试更清晰、稳定地做出手形。'
      : feedback.detail
  return { text: `${feedback.title}。${detail}`, immediate: false }
}
