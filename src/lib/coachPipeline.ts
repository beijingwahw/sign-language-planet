import { detectThumbBends, detectWave, evaluateHandShape, getThumbExtension } from './handAnalysis.ts'
import { inspectHandObservation, insufficientObservationFeedback } from './coachEvidence.ts'
import { MOTION_TEXT } from './motion.ts'
import {
  advanceStability,
  appendRecentThumbPoint,
  appendRecentWavePoint,
  resetStability,
} from './coachSession.ts'
import type { CoachSessionState, ThumbHistoryPoint, WaveHistoryPoint } from './coachSession.ts'
import type { CoachFeedback, CoachTarget, HandPoint } from '../types/coach.ts'

export interface CoachPipelineSession extends CoachSessionState {
  waveHistory: WaveHistoryPoint[]
  thumbHistory: ThumbHistoryPoint[]
}

export interface CoachFrameInput {
  source: 'camera'
  target: CoachTarget
  session: CoachPipelineSession
  landmarks: HandPoint[]
  now: number
  width: number
  height: number
  requiredFrames: number
  requiredDuration: number
}

export interface CoachFrameResult {
  session: CoachPipelineSession
  feedback: CoachFeedback
}

function resetPipelineStability(session: CoachPipelineSession): CoachPipelineSession {
  return {
    ...resetStability(session),
    waveHistory: session.waveHistory,
    thumbHistory: session.thumbHistory,
  }
}

export function processCoachFrame(input: CoachFrameInput): CoachFrameResult {
  const { target, width, height } = input
  const motionText = target.motion ? MOTION_TEXT[target.motion] : null

  const observation = inspectHandObservation(input.landmarks, width, height)
  if (observation !== 'observable') {
    return {
      session: interruptCoachEvidence(input.session),
      feedback: insufficientObservationFeedback('camera', observation, width, height, !motionText || (input.session.success && input.session.motionComplete)),
    }
  }

  const collectingThumbMotion = target.motion === 'thumb-bend' && !input.session.motionComplete
  const evaluation = evaluateHandShape(input.landmarks, target, collectingThumbMotion)
  const minimumScore = target.minimumScore ?? 80
  const meetsTarget = evaluation.matched && evaluation.score >= minimumScore
  let session = input.session

  if (meetsTarget && target.motion === 'wave' && !session.motionComplete) {
    const wrist = input.landmarks[0]
    const waveHistory = appendRecentWavePoint(session.waveHistory, {
      x: wrist.x,
      y: wrist.y,
      time: input.now,
    })
    session = { ...session, waveHistory, motionComplete: detectWave(waveHistory) }
  }
  if (meetsTarget && collectingThumbMotion) {
    const thumbHistory = appendRecentThumbPoint(session.thumbHistory, {
      extension: getThumbExtension(input.landmarks),
      time: input.now,
    })
    session = { ...session, thumbHistory, motionComplete: detectThumbBends(thumbHistory) }
  }

  if (!meetsTarget) {
    session = resetPipelineStability(session)
    return {
      session,
      feedback: {
        observation: 'observable',
        source: 'camera',
        status: 'adjust',
        title: evaluation.matched ? '接近目标，再精准一点' : '试着调整手形',
        detail: evaluation.matched
          ? `当前匹配 ${evaluation.score} 分，本次目标 ${minimumScore} 分`
          : evaluation.tips.join('；') || '请对照目标手形调整手指',
        score: evaluation.score,
        progress: 0,
        matched: false,
        motionComplete: !motionText || session.motionComplete,
        landmarks: input.landmarks,
        width,
        height,
        evaluation,
      },
    }
  }

  if (motionText && !session.motionComplete) {
    session = resetPipelineStability(session)
    return {
      session,
      feedback: {
        observation: 'observable',
        source: 'camera',
        status: 'motion',
        title: motionText.startTitle,
        detail: motionText.instruction,
        score: evaluation.score,
        progress: 0,
        matched: true,
        motionComplete: false,
        landmarks: input.landmarks,
        width,
        height,
        evaluation,
      },
    }
  }

  const stability = advanceStability(session, input.now, input.requiredFrames, input.requiredDuration)
  session = { ...stability.session, waveHistory: session.waveHistory, thumbHistory: session.thumbHistory }
  return {
    session,
    feedback: {
      observation: 'observable',
      source: 'camera',
      status: stability.succeeded ? 'success' : 'hold',
      title: stability.succeeded ? '练习成功' : '手形正确，保持稳定',
      detail: stability.succeeded
        ? motionText ? motionText.success : '手形稳定，完成得很棒'
        : `保持当前手形，稳定进度 ${Math.min(session.stableFrames, input.requiredFrames)}/${input.requiredFrames}`,
      score: evaluation.score,
      progress: stability.succeeded ? 1 : stability.progress,
      matched: true,
      motionComplete: !motionText || session.motionComplete,
      landmarks: input.landmarks,
      width,
      height,
      evaluation,
    },
  }
}

// An interrupted observation cannot contribute elapsed time or motion samples
// to a new hold. A completed repetition remains completed.
export function interruptCoachEvidence(session: CoachPipelineSession): CoachPipelineSession {
  if (session.success) return session
  return { ...resetStability(session), motionComplete: false, waveHistory: [], thumbHistory: [] }
}

export function hasCoachObservationGap(lastAt: number | null, now: number, maxGap: number): boolean {
  return lastAt !== null && (!Number.isFinite(now) || now < lastAt || now - lastAt > maxGap)
}
