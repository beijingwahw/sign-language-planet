import { getHandFraming } from './handAnalysis.ts'
import type { CoachFeedback, HandObservation, HandPoint } from '../types/coach.ts'

// This is an observation gate, not a calibrated probability of correctness.
export function inspectHandObservation(points: HandPoint[], width: number, height: number): HandObservation {
  if (points.length === 0) return 'missing'
  if (points.length !== 21 || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0
    || points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z))) return 'invalid'
  // The angle/reach scorer treats zero-length bones as bent fingers. Reject
  // degenerate geometry first so missing geometry cannot look like a fist.
  const chains = [[0,1,2,3,4],[0,5,6,7,8],[0,9,10,11,12],[0,13,14,15,16],[0,17,18,19,20]]
  const distance = (a:HandPoint,b:HandPoint) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  if (distance(points[5],points[17]) <= 0.000001
    || chains.some(chain=>chain.slice(1).some((index,i)=>distance(points[chain[i]],points[index])<=0.000001))) return 'invalid'
  const framing = getHandFraming(points)
  if (framing === 'edge') return 'out-of-frame'
  if (framing === 'far') return 'too-distant'
  return 'observable'
}

export function insufficientObservationFeedback(
  source: CoachFeedback['source'],
  observation: Exclude<HandObservation, 'observable'>,
  width: number,
  height: number,
  motionComplete: boolean,
): CoachFeedback {
  const message = {
    missing: ['没有检测到手', '请完整露出一只手，并保持光线充足'],
    invalid: ['暂时无法判断手形', '手部关键点不完整，请调整角度或避开遮挡后再试'],
    'too-distant': ['手离镜头有点远', '请让手在画面中更清晰一些，再尝试评估'],
    'out-of-frame': ['手部超出画面', '请将手完整移到画面中央，再尝试评估'],
  }[observation]
  return { observation, source, status: observation === 'missing' ? 'no-hand' : 'adjust', title: message[0], detail: message[1], score: null, progress: 0, matched: false, motionComplete, landmarks: [], width, height, evaluation: null }
}

export function classifyCoachFeedback(feedback: CoachFeedback | null): {
  coaching: 'none' | 'retry-observation' | 'handshape' | 'motion'
  eligibleMatch: boolean
} {
  if (!feedback) return { coaching: 'none', eligibleMatch: false }
  if (feedback.observation !== 'observable' || !feedback.evaluation || feedback.evaluation.framing !== 'good') {
    return { coaching: 'retry-observation', eligibleMatch: false }
  }
  const eligibleMatch = feedback.status === 'success' && feedback.matched && feedback.evaluation.matched
    && typeof feedback.score === 'number' && Number.isFinite(feedback.score) && feedback.score >= 0 && feedback.score <= 100
    && (feedback.source === 'sample' || (feedback.motionComplete && feedback.progress === 1))
  return { coaching: feedback.status === 'motion' ? 'motion' : 'handshape', eligibleMatch }
}
