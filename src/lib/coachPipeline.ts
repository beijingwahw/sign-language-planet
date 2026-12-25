import { detectThumbBends, detectWave, evaluateHandShape, getThumbExtension } from './handAnalysis.ts'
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

function adjustmentTitle(framing: CoachFeedback['evaluation']): string {
  if (framing?.framing === 'far') return '手离镜头有点远'
  if (framing?.framing === 'edge') return '手部超出画面'
  return '再调整一下手形'
}

function noHandFeedback(
  width: number,
  height: number,
  motionComplete: boolean,
): CoachFeedback {
  return {
    source: 'camera',
    status: 'no-hand',
    title: '没有检测到手',
    detail: '请将一只手放入画面，并保持光线充足',
    score: null,
    progress: 0,
    matched: false,
    motionComplete,
    landmarks: [],
    width,
    height,
    evaluation: null,
  }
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
  const initialMotionComplete = !motionText || input.session.motionComplete

  if (input.landmarks.length !== 21) {
    return {
      session: resetPipelineStability(input.session),
      feedback: noHandFeedback(width, height, initialMotionComplete),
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
        source: 'camera',
        status: 'adjust',
        title: evaluation.matched ? '接近目标，再精准一点' : adjustmentTitle(evaluation),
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
