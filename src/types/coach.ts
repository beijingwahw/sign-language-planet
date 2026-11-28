export type HandShape =
  | 'open'
  | 'fist'
  | 'thumbs-up'
  | 'point'
  | 'victory'
  | 'three'
  | 'love'

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'

export type HandMotion = 'wave' | 'thumb-bend'

export interface CoachTarget {
  shape: HandShape
  motion?: HandMotion
  minimumScore?: number
  holdDuration?: number
}

export interface HandPoint {
  x: number
  y: number
  z: number
}

export interface ShapeEvaluation {
  score: number
  matched: boolean
  fingers: Record<FingerName, boolean>
  mismatches: FingerName[]
  framing: 'good' | 'far' | 'edge'
  tips: string[]
  landmarks: HandPoint[]
}

export interface CoachFeedback {
  source: 'camera' | 'sample'
  status: 'no-hand' | 'adjust' | 'hold' | 'motion' | 'success'
  title: string
  detail: string
  score: number | null
  progress: number
  matched: boolean
  motionComplete: boolean
  landmarks: HandPoint[]
  width: number
  height: number
  evaluation: ShapeEvaluation | null
}

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'error'

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error'
