import type {
  CoachTarget,
  FingerName,
  HandPoint,
  HandShape,
  ShapeEvaluation,
} from '../types/coach'

export const FINGER_LABELS: Record<FingerName, string> = {
  thumb: '拇指',
  index: '食指',
  middle: '中指',
  ring: '无名指',
  pinky: '小指',
}

const FINGER_NAMES: readonly FingerName[] = [
  'thumb',
  'index',
  'middle',
  'ring',
  'pinky',
]

const FINGER_CHAINS: Record<FingerName, readonly [number, number, number, number]> = {
  thumb: [1, 2, 3, 4],
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20],
}

export const TARGET_SHAPES: Record<HandShape, Record<FingerName, boolean>> = {
  open: { thumb: true, index: true, middle: true, ring: true, pinky: true },
  fist: { thumb: false, index: false, middle: false, ring: false, pinky: false },
  'thumbs-up': { thumb: true, index: false, middle: false, ring: false, pinky: false },
  point: { thumb: false, index: true, middle: false, ring: false, pinky: false },
  victory: { thumb: false, index: true, middle: true, ring: false, pinky: false },
  three: { thumb: false, index: true, middle: true, ring: true, pinky: false },
  love: { thumb: true, index: true, middle: false, ring: false, pinky: true },
}

const EMPTY_FINGERS: Record<FingerName, boolean> = {
  thumb: false,
  index: false,
  middle: false,
  ring: false,
  pinky: false,
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function distance(a: HandPoint, b: HandPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

function angle(a: HandPoint, vertex: HandPoint, c: HandPoint): number {
  const ab = { x: a.x - vertex.x, y: a.y - vertex.y, z: a.z - vertex.z }
  const cb = { x: c.x - vertex.x, y: c.y - vertex.y, z: c.z - vertex.z }
  const magnitude = Math.hypot(ab.x, ab.y, ab.z) * Math.hypot(cb.x, cb.y, cb.z)
  if (magnitude < 0.000001) return 0
  const dot = ab.x * cb.x + ab.y * cb.y + ab.z * cb.z
  return Math.acos(Math.min(1, Math.max(-1, dot / magnitude))) * 180 / Math.PI
}

function straightness(value: number): number {
  return clamp((value - 65) / 105)
}

function fingerExtension(points: HandPoint[], finger: FingerName): number {
  const chain = FINGER_CHAINS[finger]
  const first = points[chain[0]]
  const second = points[chain[1]]
  const third = points[chain[2]]
  const tip = points[chain[3]]
  const wrist = points[0]
  const boneLength = distance(first, second) + distance(second, third) + distance(third, tip)
  const fullReach = distance(wrist, first) + boneLength
  if (boneLength < 0.000001 || fullReach < 0.000001) return 0
  const reach = clamp((distance(wrist, tip) / fullReach - 0.45) / 0.45)

  if (finger !== 'thumb') {
    const mcp = straightness(angle(wrist, first, second))
    const pip = straightness(angle(first, second, third))
    const dip = straightness(angle(second, third, tip))
    return clamp(mcp * 0.2 + pip * 0.45 + dip * 0.2 + reach * 0.15)
  }

  const palmWidth = distance(points[5], points[17])
  if (palmWidth < 0.000001) return 0
  const cmc = straightness(angle(wrist, first, second))
  const mcp = straightness(angle(first, second, third))
  const ip = straightness(angle(second, third, tip))
  const joints = cmc * 0.2 + mcp * 0.35 + ip * 0.45
  let nearestFinger = Number.POSITIVE_INFINITY
  for (let index = 5; index <= 20; index += 1) {
    nearestFinger = Math.min(nearestFinger, distance(tip, points[index]))
  }
  const clearance = clamp((nearestFinger / palmWidth - 0.2) / 0.65)
  return clamp((joints * 0.85 + reach * 0.15) * (0.35 + clearance * 0.65))
}

export function getThumbExtension(points: HandPoint[]): number {
  return fingerExtension(points, 'thumb')
}

function isCompleteHand(landmarks: HandPoint[]): boolean {
  return landmarks.length >= 21 && landmarks.slice(0, 21).every((point) =>
    Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z))
}

export function getHandFraming(landmarks: HandPoint[]): ShapeEvaluation['framing'] {
  const xs = landmarks.slice(0, 21).map((point) => point.x)
  const ys = landmarks.slice(0, 21).map((point) => point.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const outside = landmarks.slice(0, 21).some((point) =>
    point.x < 0.005 || point.x > 0.995 || point.y < 0.005 || point.y > 0.995)
  const handSpan = Math.hypot(maxX - minX, maxY - minY)
  return outside ? 'edge' : handSpan < 0.22 ? 'far' : 'good'
}

export function evaluateHandShape(
  landmarks: HandPoint[],
  target: CoachTarget,
  duringMotion = false,
): ShapeEvaluation {
  const desired = TARGET_SHAPES[target.shape]
  const scoredFingers = FINGER_NAMES.filter((finger) =>
    (target.shape !== 'fist' || finger !== 'thumb')
    && (!duringMotion || target.motion !== 'thumb-bend' || finger !== 'thumb'))

  if (!isCompleteHand(landmarks)) {
    return {
      score: 0,
      matched: false,
      fingers: { ...EMPTY_FINGERS },
      mismatches: scoredFingers.filter((finger) => desired[finger]),
      framing: 'good',
      tips: ['请完整露出手部，避开遮挡后再试'],
      landmarks,
    }
  }

  const extensions = Object.fromEntries(FINGER_NAMES.map((finger) => [
    finger,
    fingerExtension(landmarks, finger),
  ])) as Record<FingerName, number>
  const fingers = Object.fromEntries(FINGER_NAMES.map((finger) => [
    finger,
    extensions[finger] >= 0.55,
  ])) as Record<FingerName, boolean>
  const qualities = Object.fromEntries(scoredFingers.map((finger) => {
    const agreement = desired[finger] ? extensions[finger] : 1 - extensions[finger]
    return [finger, clamp(0.5 + (agreement - 0.55) * 2.5)]
  })) as Record<FingerName, number>

  const framing = getHandFraming(landmarks)

  const baseScore = scoredFingers.reduce((total, finger) => total + qualities[finger], 0)
    / scoredFingers.length * 100
  const mismatches = scoredFingers
    .filter((finger) => fingers[finger] !== desired[finger])
    .sort((a, b) => qualities[a] - qualities[b])
  const rawScore = mismatches.length === 0
    ? 82 + baseScore * 0.18
    : Math.min(79, baseScore)
  const score = Math.round(rawScore * (framing === 'good' ? 1 : 0.75))
  const matched = mismatches.length === 0 && score >= 80

  const tips = mismatches.slice(0, 2).map((finger) =>
    `请${desired[finger] ? '伸直' : '弯曲'}${FINGER_LABELS[finger]}`)
  if (tips.length < 2 && framing === 'far') tips.push('手有点小，请靠近镜头一些')
  if (tips.length < 2 && framing === 'edge') tips.push('手部超出画面，请往中央移动一些')

  return {
    score,
    matched,
    fingers,
    mismatches,
    framing,
    tips: tips.slice(0, 2),
    landmarks,
  }
}

export function detectWave(
  history: { x: number; y: number; time: number }[],
): boolean {
  const valid = history
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y)
      && Number.isFinite(point.time))
    .sort((a, b) => a.time - b.time)
  if (valid.length < 6) return false
  const latestTime = valid[valid.length - 1].time
  const recent = valid.filter((point) => latestTime - point.time <= 4000)
  if (recent.length < 6 || latestTime - recent[0].time < 450) return false

  const smoothed = recent.map((point, index) => {
    const previous = recent[Math.max(0, index - 1)]
    const next = recent[Math.min(recent.length - 1, index + 1)]
    return { x: (previous.x + point.x + next.x) / 3, time: point.time }
  })
  const xs = smoothed.map((point) => point.x)
  if (Math.max(...xs) - Math.min(...xs) < 0.06) return false

  let direction = 0
  let anchor = smoothed[0].x
  let extreme = anchor
  let reversals = 0
  let lastReversalTime = smoothed[0].time

  for (const point of smoothed.slice(1)) {
    if (direction === 0) {
      const delta = point.x - anchor
      if (Math.abs(delta) >= 0.02) {
        direction = Math.sign(delta)
        extreme = point.x
      }
      continue
    }

    if (direction > 0) {
      if (point.x >= extreme) {
        extreme = point.x
        continue
      }
      if (extreme - point.x >= 0.02 && point.time - lastReversalTime >= 120) {
        reversals += 1
        direction = -1
        extreme = point.x
        lastReversalTime = point.time
      }
    } else {
      if (point.x <= extreme) {
        extreme = point.x
        continue
      }
      if (point.x - extreme >= 0.02 && point.time - lastReversalTime >= 120) {
        reversals += 1
        direction = 1
        extreme = point.x
        lastReversalTime = point.time
      }
    }
  }

  return reversals >= 2
}

export function detectThumbBends(
  samples: { extension: number; time: number }[],
): boolean {
  const sorted = samples
    .filter((sample) => Number.isFinite(sample.extension) && Number.isFinite(sample.time))
    .sort((a, b) => a.time - b.time)
  if (sorted.length < 6) return false
  const latest = sorted[sorted.length - 1].time
  const recent = sorted.filter((sample) => latest - sample.time <= 5000)
  if (recent.length < 6 || latest - recent[0].time < 500) return false

  let phase: 'extended' | 'bent' | null = null
  let lastChange = 0
  let bends = 0
  for (const sample of recent) {
    const state = sample.extension >= 0.6 ? 'extended' : sample.extension <= 0.35 ? 'bent' : null
    if (!state) continue
    if (phase === null) {
      phase = state
      lastChange = sample.time
      continue
    }
    if (state !== phase && sample.time - lastChange >= 250) {
      if (state === 'bent') bends += 1
      phase = state
      lastChange = sample.time
    }
  }
  return bends >= 2 && phase === 'extended'
}
