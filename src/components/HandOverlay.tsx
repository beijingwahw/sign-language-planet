import type { HandPoint } from '../types/coach'

interface HandOverlayProps {
  landmarks: HandPoint[]
  width: number
  height: number
  mirrored?: boolean
}

const CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
]

const FINGERTIPS = new Set([4, 8, 12, 16, 20])

export default function HandOverlay({
  landmarks,
  width,
  height,
  mirrored = false,
}: HandOverlayProps) {
  if (landmarks.length === 0 || width <= 0 || height <= 0) return null
  const points = landmarks.map((point) => ({
    x: (mirrored ? 1 - point.x : point.x) * width,
    y: point.y * height,
  }))
  const jointRadius = Math.max(2, Math.min(width, height) * 0.008)
  const tipRadius = Math.max(3, Math.min(width, height) * 0.013)

  return (
    <svg
      className="hand-overlay"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    >
      {CONNECTIONS.map(([from, to]) => {
        const start = points[from]
        const end = points[to]
        if (!start || !end) return null
        return (
          <line
            key={`${from}-${to}`}
            className="hand-bone"
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
      {points.map((point, index) => {
        const fingertip = FINGERTIPS.has(index)
        return (
          <circle
            key={index}
            className={fingertip ? 'hand-joint hand-fingertip' : 'hand-joint'}
            cx={point.x}
            cy={point.y}
            r={fingertip ? tipRadius : jointRadius}
          />
        )
      })}
    </svg>
  )
}
