import type { HandMotion, HandShape } from '../types/coach'

interface HandIllustrationProps {
  shape: HandShape
  playing?: boolean
  playbackControlled?: boolean
  showMotion?: boolean
  motion?: HandMotion
  className?: string
}

const FINGER_PATHS = {
  thumb: 'M88 147 C72 143 58 132 47 119',
  index: 'M94 126 C91 103 87 78 85 58',
  middle: 'M119 114 C119 88 119 61 120 37',
  ring: 'M142 122 C147 100 151 78 153 56',
  pinky: 'M160 137 C170 119 178 101 184 86',
}

const EXTENDED: Record<HandShape, (keyof typeof FINGER_PATHS)[]> = {
  open: ['thumb', 'index', 'middle', 'ring', 'pinky'],
  fist: [],
  'thumbs-up': [],
  point: ['index'],
  victory: ['index', 'middle'],
  three: ['index', 'middle', 'ring'],
  love: ['thumb', 'index', 'pinky'],
}

function Finger({ path }: { path: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke="#b78063" strokeWidth="27" />
      <path d={path} stroke="var(--hand-skin, #f4c6a6)" strokeWidth="23" />
    </g>
  )
}

export default function HandIllustration({
  shape,
  playing = false,
  playbackControlled = false,
  showMotion = false,
  motion,
  className = '',
}: HandIllustrationProps) {
  const isThumbsUp = shape === 'thumbs-up'
  const isFist = shape === 'fist'
  const isThumbBend = motion === 'thumb-bend'
  const extended = EXTENDED[shape]
  const label = isThumbBend
    ? '伸出拇指并弯曲两下'
    : shape === 'love' ? '我爱你' : shape === 'thumbs-up' ? '竖起大拇指' : '目标手形'

  return (
    <svg
      className={`hand-illustration ${(playing || playbackControlled) ? 'is-playing' : ''} ${playbackControlled && !playing ? 'is-paused' : ''} ${motion ? `motion-${motion}` : ''} ${className}`}
      viewBox="0 0 240 240"
      role="img"
      aria-label={`${label}示意图`}
    >
      <g className="hand-drawing">
        {extended.map((finger) => <Finger key={finger} path={FINGER_PATHS[finger]} />)}
        {isThumbsUp && <g className="thumb-bend-group"><Finger path="M95 142 C81 123 79 91 80 57" /></g>}
        <path
          d={isFist
            ? 'M83 113 C94 94 145 91 162 113 C177 133 172 161 160 182 L155 217 L91 217 L82 183 C68 167 64 144 72 127 C75 121 78 117 83 113Z'
            : 'M86 108 C104 98 142 98 159 113 C175 128 176 153 165 179 L155 217 L92 217 L83 184 C70 174 63 157 68 142 C71 131 77 118 86 108Z'}
          fill="var(--hand-skin, #f4c6a6)"
          stroke="#b78063"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {isThumbsUp ? (
          <g fill="none" stroke="#c58e6f" strokeWidth="2.3" strokeLinecap="round">
            <path d="M101 121 C119 112 150 116 160 127" />
            <path d="M103 137 C123 128 150 133 161 142" />
            <path d="M107 153 C126 146 148 150 157 159" />
            <path d="M109 169 C125 165 141 168 148 175" />
          </g>
        ) : (
          <g fill="none" stroke="#c58e6f" strokeWidth="2.1" strokeLinecap="round">
            {!extended.includes('index') && !isFist && <path d="M93 127 C102 116 113 120 116 134" />}
            {!extended.includes('middle') && !isFist && <path d="M117 125 C128 113 140 120 140 136" />}
            {!extended.includes('ring') && !isFist && <path d="M140 133 C151 123 161 130 160 143" />}
            {isFist && (
              <>
                <path d="M83 121 C91 111 101 111 107 121 L108 144" />
                <path d="M107 113 C116 104 127 108 131 119 L130 145" />
                <path d="M132 113 C141 106 152 111 155 123 L151 146" />
                <path d="M155 121 C165 122 168 132 163 145" />
                <path d="M79 144 C99 135 127 138 149 151" stroke="#b78063" strokeWidth="21" />
                <path d="M79 144 C99 135 127 138 149 151" stroke="var(--hand-skin, #f4c6a6)" strokeWidth="17" />
              </>
            )}
            <path d="M105 174 C116 180 132 180 141 174" opacity=".65" />
          </g>
        )}
        <path d="M96 217 L95 230 L154 230 L153 217" fill="var(--hand-skin, #f4c6a6)" stroke="#b78063" strokeWidth="1.8" />
      </g>
      {(showMotion || playing) && (isThumbBend ? (
        <g className="thumb-motion-hint" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M103 42 C119 28 141 34 148 52" />
          <path d="M143 47 L149 55 L151 44" />
          <text x="158" y="43" fill="currentColor" stroke="none" fontSize="15" fontFamily="inherit">×2</text>
        </g>
      ) : (
        <g className="motion-lines" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M43 72 C30 89 29 110 37 127" />
          <path d="M29 57 C9 84 9 117 21 140" opacity=".55" />
          <path d="M199 63 C213 84 214 106 206 124" />
          <path d="M214 49 C235 78 235 113 221 138" opacity=".55" />
        </g>
      ))}
    </svg>
  )
}
