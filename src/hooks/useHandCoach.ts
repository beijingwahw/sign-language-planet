import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { detectThumbBends, detectWave, evaluateHandShape, getThumbExtension } from '../lib/handAnalysis'
import { MOTION_TEXT } from '../lib/motion'
import type {
  CameraStatus,
  CoachFeedback,
  CoachTarget,
  HandPoint,
  ModelStatus,
} from '../types/coach'

interface HandCoach {
  videoRef: RefObject<HTMLVideoElement | null>
  cameraStatus: CameraStatus
  modelStatus: ModelStatus
  error: string | null
  feedback: CoachFeedback | null
  isSampleLoading: boolean
  startCamera(target: CoachTarget): Promise<void>
  stopCamera(): void
  analyzeSample(image: HTMLImageElement, target: CoachTarget): Promise<void>
  resetFeedback(): void
}

interface CoachSession {
  target: CoachTarget
  stableFrames: number
  stableSince: number | null
  waveHistory: { x: number; y: number; time: number }[]
  thumbHistory: { extension: number; time: number }[]
  motionComplete: boolean
  success: boolean
}

const FRAME_INTERVAL = 110
const REQUIRED_STABLE_FRAMES = 14
const MIN_STABLE_DURATION = 1300

let sharedLandmarker: Promise<HandLandmarker> | null = null

function errorReason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '未知错误'
}

function modelError(error: unknown): Error {
  const message = /Unable to open zip|Failed to fetch|Load failed/i.test(errorReason(error))
    ? '本地手形模型文件缺失或无法读取，请检查 AI 文件后重试'
    : '本地手形模型初始化失败，请重试；也可以先通过课程示范学习'
  const failure = new Error(message, { cause: error })
  failure.name = 'HandModelError'
  return failure
}

async function createLandmarker(): Promise<HandLandmarker> {
  const fileset = await FilesetResolver.forVisionTasks('/ai/wasm')
  const options = {
    numHands: 1,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    runningMode: 'VIDEO' as const,
  }
  try {
    return await HandLandmarker.createFromOptions(fileset, {
      ...options,
      baseOptions: { modelAssetPath: '/ai/hand_landmarker.task', delegate: 'GPU' },
    })
  } catch {
    return HandLandmarker.createFromOptions(fileset, {
      ...options,
      baseOptions: { modelAssetPath: '/ai/hand_landmarker.task', delegate: 'CPU' },
    })
  }
}

function getLandmarker(): Promise<HandLandmarker> {
  if (!sharedLandmarker) {
    const pending = createLandmarker()
    sharedLandmarker = pending
    void pending.catch(() => {
      if (sharedLandmarker === pending) sharedLandmarker = null
    })
  }
  return sharedLandmarker
}

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}

function waitForMetadata(video: HTMLVideoElement, signal: AbortSignal): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener('loadedmetadata', onLoaded)
      video.removeEventListener('error', onError)
      signal.removeEventListener('abort', onAbort)
      window.clearTimeout(timeout)
    }
    const onLoaded = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('无法读取摄像头画面，请重试'))
    }
    const onAbort = () => {
      cleanup()
      reject(new DOMException('操作已取消', 'AbortError'))
    }
    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('摄像头启动超时，请重试'))
    }, 15000)
    video.addEventListener('loadedmetadata', onLoaded, { once: true })
    video.addEventListener('error', onError, { once: true })
    signal.addEventListener('abort', onAbort, { once: true })
    if (signal.aborted) onAbort()
  })
}

function cameraFailure(error: unknown): { status: CameraStatus; message: string } {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return {
      status: 'denied',
      message: '摄像头权限未开启，请在浏览器中允许访问后重试',
    }
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return { status: 'unavailable', message: '未找到可用摄像头，请连接设备后重试' }
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return { status: 'unavailable', message: '摄像头无法启动，可能正被其他应用占用' }
  }
  return { status: 'error', message: `摄像头启动失败，请重试（${errorReason(error)}）` }
}

function adjustmentTitle(feedback: CoachFeedback['evaluation']): string {
  if (feedback?.framing === 'far') return '手离镜头有点远'
  if (feedback?.framing === 'edge') return '手部超出画面'
  return '再调整一下手形'
}

function noHandFeedback(
  source: CoachFeedback['source'],
  width: number,
  height: number,
  motionComplete = false,
): CoachFeedback {
  return {
    source,
    status: 'no-hand',
    title: source === 'sample' ? '图片中没有检测到手' : '没有检测到手',
    detail: source === 'sample'
      ? '图片中未检测到清晰手部，请选择其他图片或使用摄像头练习'
      : '请将一只手放入画面，并保持光线充足',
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

export function useHandCoach(): HandCoach {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const generationRef = useRef(0)
  const mountedRef = useRef(true)
  const lastFrameAtRef = useRef(0)
  const sessionRef = useRef<CoachSession | null>(null)
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle')
  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<CoachFeedback | null>(null)
  const [isSampleLoading, setIsSampleLoading] = useState(false)

  const clearCameraResources = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    if (streamRef.current) stopStream(streamRef.current)
    streamRef.current = null
    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
  }, [])

  const stopCamera = useCallback(() => {
    generationRef.current += 1
    clearCameraResources()
    sessionRef.current = null
    if (!mountedRef.current) return
    setCameraStatus('idle')
    setFeedback(null)
    setIsSampleLoading(false)
    setError(null)
  }, [clearCameraResources])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      stopCamera()
    }
  }, [stopCamera])

  const ensureModel = useCallback(async (): Promise<HandLandmarker> => {
    if (mountedRef.current) {
      setModelStatus((status) => status === 'ready' ? 'ready' : 'loading')
    }
    try {
      const landmarker = await getLandmarker()
      if (mountedRef.current) setModelStatus('ready')
      return landmarker
    } catch (cause) {
      const failure = cause instanceof Error && cause.name === 'HandModelError'
        ? cause
        : modelError(cause)
      if (mountedRef.current && sharedLandmarker === null) setModelStatus('error')
      throw failure
    }
  }, [])

  const startCamera = useCallback(async (target: CoachTarget) => {
    generationRef.current += 1
    const generation = generationRef.current
    clearCameraResources()
    const controller = new AbortController()
    abortRef.current = controller
    sessionRef.current = {
      target,
      stableFrames: 0,
      stableSince: null,
      waveHistory: [],
      thumbHistory: [],
      motionComplete: false,
      success: false,
    }
    lastFrameAtRef.current = 0
    setCameraStatus('requesting')
    setFeedback(null)
    setError(null)
    setIsSampleLoading(false)

    const isCurrent = () => mountedRef.current
      && generationRef.current === generation
      && !controller.signal.aborted

    if (!navigator.mediaDevices?.getUserMedia) {
      clearCameraResources()
      sessionRef.current = null
      setCameraStatus('unavailable')
      setError('当前浏览器无法使用摄像头，请检查浏览器与安全连接设置')
      return
    }

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
    } catch (cause) {
      if (!isCurrent()) return
      clearCameraResources()
      sessionRef.current = null
      const failure = cameraFailure(cause)
      setCameraStatus(failure.status)
      setError(failure.message)
      return
    }

    if (!isCurrent()) {
      stopStream(stream)
      return
    }
    streamRef.current = stream

    try {
      const video = videoRef.current
      if (!video) throw new Error('摄像头画面尚未准备好，请重试')
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      await waitForMetadata(video, controller.signal)
      if (!isCurrent()) return
      await video.play()
      if (!isCurrent()) return
      setCameraStatus('active')
      const landmarker = await ensureModel()
      if (!isCurrent()) return

      const tick = (frameTime: number) => {
        rafRef.current = null
        if (!isCurrent()) return
        const schedule = () => {
          if (isCurrent()) rafRef.current = requestAnimationFrame(tick)
        }
        const session = sessionRef.current
        if (!session || session.target !== target) return
        if (session.success || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
          schedule()
          return
        }
        if (frameTime - lastFrameAtRef.current < FRAME_INTERVAL) {
          schedule()
          return
        }
        lastFrameAtRef.current = frameTime

        let detected: HandPoint[] = []
        try {
          const result = landmarker.detectForVideo(video, performance.now())
          const firstHand = result.landmarks[0]
          if (firstHand?.length === 21) {
            detected = firstHand.map((point) => ({ x: point.x, y: point.y, z: point.z }))
          }
        } catch {
          if (isCurrent()) setError('视频手形分析暂时失败，正在重试')
          schedule()
          return
        }
        if (!isCurrent()) return
        setError(null)
        const now = performance.now()
        const width = video.videoWidth
        const height = video.videoHeight
        const motionText = target.motion ? MOTION_TEXT[target.motion] : null
        const motionComplete = !motionText || session.motionComplete

        if (detected.length !== 21) {
          session.stableFrames = 0
          session.stableSince = null
          setFeedback(noHandFeedback('camera', width, height, motionComplete))
          schedule()
          return
        }

        const collectingThumbMotion = target.motion === 'thumb-bend' && !session.motionComplete
        const evaluation = evaluateHandShape(detected, target, collectingThumbMotion)
        const minimumScore = target.minimumScore ?? 80
        const meetsTarget = evaluation.matched && evaluation.score >= minimumScore
        if (meetsTarget && target.motion === 'wave' && !session.motionComplete) {
          const wrist = detected[0]
          session.waveHistory.push({ x: wrist.x, y: wrist.y, time: now })
          session.waveHistory = session.waveHistory.filter((point) => now - point.time <= 4000)
          session.motionComplete = detectWave(session.waveHistory)
        }
        if (meetsTarget && collectingThumbMotion) {
          const extension = getThumbExtension(detected)
          session.thumbHistory.push({ extension, time: now })
          session.thumbHistory = session.thumbHistory.filter((point) => now - point.time <= 5000)
          session.motionComplete = detectThumbBends(session.thumbHistory)
        }

        if (!meetsTarget) {
          session.stableFrames = 0
          session.stableSince = null
          setFeedback({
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
            landmarks: detected,
            width,
            height,
            evaluation,
          })
          schedule()
          return
        }

        if (motionText && !session.motionComplete) {
          session.stableFrames = 0
          session.stableSince = null
          setFeedback({
            source: 'camera',
            status: 'motion',
            title: motionText.startTitle,
            detail: motionText.instruction,
            score: evaluation.score,
            progress: 0,
            matched: true,
            motionComplete: false,
            landmarks: detected,
            width,
            height,
            evaluation,
          })
          schedule()
          return
        }

        if (session.stableSince === null) session.stableSince = now
        session.stableFrames += 1
        const stableDuration = now - session.stableSince
        const requiredDuration = target.holdDuration ?? MIN_STABLE_DURATION
        const requiredFrames = target.holdDuration === undefined
          ? REQUIRED_STABLE_FRAMES
          : Math.max(1, Math.ceil(target.holdDuration / FRAME_INTERVAL))
        const progress = Math.min(1, session.stableFrames / requiredFrames, stableDuration / requiredDuration)
        const succeeded = session.stableFrames >= requiredFrames && stableDuration >= requiredDuration
        if (succeeded) session.success = true
        setFeedback({
          source: 'camera',
          status: succeeded ? 'success' : 'hold',
          title: succeeded ? '练习成功' : '手形正确，保持稳定',
          detail: succeeded
            ? motionText ? motionText.success : '手形稳定，完成得很棒'
            : `保持当前手形，稳定进度 ${Math.min(session.stableFrames, requiredFrames)}/${requiredFrames}`,
          score: evaluation.score,
          progress: succeeded ? 1 : progress,
          matched: true,
          motionComplete: !motionText || session.motionComplete,
          landmarks: detected,
          width,
          height,
          evaluation,
        })
        schedule()
      }

      rafRef.current = requestAnimationFrame(tick)
    } catch (cause) {
      if (!isCurrent()) return
      clearCameraResources()
      sessionRef.current = null
      setCameraStatus('error')
      setFeedback(null)
      setError(cause instanceof Error && cause.name === 'HandModelError'
        ? cause.message
        : `摄像头画面启动失败，请重试（${errorReason(cause)}）`)
    }
  }, [clearCameraResources, ensureModel])

  const analyzeSample = useCallback(async (image: HTMLImageElement, target: CoachTarget) => {
    generationRef.current += 1
    const generation = generationRef.current
    clearCameraResources()
    sessionRef.current = null
    setCameraStatus('idle')
    setFeedback(null)
    setError(null)
    setIsSampleLoading(true)
    const isCurrent = () => mountedRef.current && generationRef.current === generation

    try {
      if (image.naturalWidth === 0) await image.decode()
      if (!isCurrent()) return
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        throw new Error('图片尚未加载完成')
      }
      const landmarker = await ensureModel()
      if (!isCurrent()) return
      const result = landmarker.detectForVideo(image, performance.now())
      if (!isCurrent()) return
      setError(null)
      const width = image.naturalWidth
      const height = image.naturalHeight
      const firstHand = result.landmarks[0]
      if (firstHand?.length !== 21) {
        setFeedback(noHandFeedback('sample', width, height, target.motion === undefined))
        return
      }
      const landmarks = firstHand.map((point) => ({ x: point.x, y: point.y, z: point.z }))
      const evaluation = evaluateHandShape(landmarks, target)
      const minimumScore = target.minimumScore ?? 80
      const meetsTarget = evaluation.matched && evaluation.score >= minimumScore
      setFeedback({
        source: 'sample',
        status: meetsTarget ? 'success' : 'adjust',
        title: meetsTarget ? '手形匹配' : evaluation.matched ? '接近目标，再精准一点' : adjustmentTitle(evaluation),
        detail: meetsTarget
          ? target.motion
            ? `图片手形符合目标，${MOTION_TEXT[target.motion].action}动作请用摄像头完成`
            : '这张图片符合目标手形'
          : evaluation.matched
            ? `当前匹配 ${evaluation.score} 分，本次目标 ${minimumScore} 分`
            : evaluation.tips.join('；') || '请对照目标手形调整手指',
        score: evaluation.score,
        progress: meetsTarget ? 1 : 0,
        matched: meetsTarget,
        motionComplete: target.motion === undefined,
        landmarks,
        width,
        height,
        evaluation,
      })
    } catch (cause) {
      if (!isCurrent()) return
      setFeedback(null)
      setError(cause instanceof Error && cause.name === 'HandModelError'
        ? cause.message
        : `图片分析失败，请确认图片已加载后重试（${errorReason(cause)}）`)
    } finally {
      if (isCurrent()) setIsSampleLoading(false)
    }
  }, [clearCameraResources, ensureModel])

  const resetFeedback = useCallback(() => {
    setFeedback(null)
    const session = sessionRef.current
    if (session) {
      session.stableFrames = 0
      session.stableSince = null
      session.waveHistory = []
      session.thumbHistory = []
      session.motionComplete = false
      session.success = false
    }
  }, [])

  return {
    videoRef,
    cameraStatus,
    modelStatus,
    error,
    feedback,
    isSampleLoading,
    startCamera,
    stopCamera,
    analyzeSample,
    resetFeedback,
  }
}
