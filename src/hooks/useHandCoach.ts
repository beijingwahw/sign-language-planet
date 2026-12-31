import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { evaluateHandShape } from '../lib/handAnalysis'
import { inspectHandObservation, insufficientObservationFeedback } from '../lib/coachEvidence'
import { MOTION_TEXT } from '../lib/motion'
import { createCoachSession } from '../lib/coachSession'
import type { CoachSessionState } from '../lib/coachSession'
import { hasCoachObservationGap, interruptCoachEvidence, processCoachFrame } from '../lib/coachPipeline'
import { advanceFrameEpoch, beginCameraSession, canProcessVideoFrame, cancelCameraSession, createCameraLifecycle, isCameraCallbackCurrent, stopMediaTracks } from '../lib/cameraLifecycle'
import type {
  AttributedCoachFeedback,
  PracticeAttempt,
  CameraStatus,
  CoachTarget,
  HandPoint,
  ModelStatus,
} from '../types/coach'

interface HandCoach {
  videoRef: RefObject<HTMLVideoElement | null>
  cameraStatus: CameraStatus
  modelStatus: ModelStatus
  error: string | null
  feedback: AttributedCoachFeedback | null
  isSampleLoading: boolean
  startCamera(target: CoachTarget, attempt: PracticeAttempt): Promise<void>
  stopCamera(): void
  analyzeSample(image: HTMLImageElement, target: CoachTarget, attempt: PracticeAttempt): Promise<void>
  resetFeedback(attempt: PracticeAttempt): void
}

const FRAME_INTERVAL = 110
const MAX_OBSERVATION_GAP = FRAME_INTERVAL * 3
const REQUIRED_STABLE_FRAMES = 14
const MIN_STABLE_DURATION = 1300

let sharedLandmarker: Promise<HandLandmarker> | null = null

function errorReason(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '未知错误'
}

function modelError(error: unknown): Error {
  const message = !navigator.onLine
    ? '当前离线，AI 资源可能尚未下载。可先学习课程示范，联网后在“离线学习”中准备 AI 资源包。'
    : /Unable to open zip|Failed to fetch|Load failed/i.test(errorReason(error))
      ? '本地手形模型文件缺失或无法读取，请检查 AI 文件后重试'
      : '本地手形模型初始化失败，请重试；也可以先通过课程示范学习'
  const failure = new Error(message, { cause: error })
  failure.name = 'HandModelError'
  return failure
}

async function createLandmarker(): Promise<HandLandmarker> {
  const fileset = await FilesetResolver.forVisionTasks(`${import.meta.env.BASE_URL}ai/wasm`)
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
      baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}ai/hand_landmarker.task`, delegate: 'GPU' },
    })
  } catch {
    return HandLandmarker.createFromOptions(fileset, {
      ...options,
      baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}ai/hand_landmarker.task`, delegate: 'CPU' },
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

export function useHandCoach(): HandCoach {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const lifecycleRef = useRef(createCameraLifecycle())
  const mountedRef = useRef(true)
  const attemptRef = useRef<PracticeAttempt | null>(null)
  const lastFrameAtRef = useRef(0)
  const sessionRef = useRef<(CoachSessionState & {
    waveHistory: { x: number; y: number; time: number }[]
    thumbHistory: { extension: number; time: number }[]
  }) | null>(null)
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle')
  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<AttributedCoachFeedback | null>(null)
  const [isSampleLoading, setIsSampleLoading] = useState(false)

  const clearCameraResources = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    if (streamRef.current) stopMediaTracks(streamRef.current)
    streamRef.current = null
    const video = videoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
  }, [])

  const stopCamera = useCallback(() => {
    attemptRef.current = null
    lifecycleRef.current = cancelCameraSession(lifecycleRef.current)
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

  const startCamera = useCallback(async (target: CoachTarget, attempt: PracticeAttempt) => {
    attemptRef.current = attempt
    const session = beginCameraSession(lifecycleRef.current)
    lifecycleRef.current = session.state
    const generation = session.generation
    clearCameraResources()
    const controller = new AbortController()
    abortRef.current = controller
    sessionRef.current = {
      ...createCoachSession(target),
      waveHistory: [],
      thumbHistory: [],
    }
    lastFrameAtRef.current = 0
    setCameraStatus('requesting')
    setFeedback(null)
    setError(null)
    setIsSampleLoading(false)

    const isCurrent = () => mountedRef.current
      && isCameraCallbackCurrent(lifecycleRef.current, generation)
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
      stopMediaTracks(stream)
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

      let previousObservationAt: number | null = null
      let previousMediaTime: number | null = null
      let interrupted = false
      const interrupt = () => {
        if (!isCurrent()) return
        const current = sessionRef.current
        if (!current || current.success || interrupted) return
        interrupted = true
        previousObservationAt = null
        lifecycleRef.current = advanceFrameEpoch(lifecycleRef.current).state
        Object.assign(current, interruptCoachEvidence(current))
        setFeedback(null)
        setError('画面观察暂时中断，恢复后将重新开始本次保持与动作检测')
      }
      const endSource = () => {
        if (!isCurrent()) return
        lifecycleRef.current = cancelCameraSession(lifecycleRef.current)
        clearCameraResources()
        sessionRef.current = null
        setCameraStatus('error')
        setFeedback(null)
        setError('摄像头已断开，请重新连接或使用课程示范')
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') interrupt()
      }, { signal: controller.signal })
      const ownedTrack = stream.getVideoTracks()[0]
      video.addEventListener('waiting', interrupt, { signal: controller.signal })
      ownedTrack?.addEventListener('mute', interrupt, { signal: controller.signal })
      ownedTrack?.addEventListener('ended', endSource, { signal: controller.signal })

      const tick = (frameTime: number) => {
        rafRef.current = null
        if (!isCurrent()) return
        const schedule = () => {
          if (isCurrent()) rafRef.current = requestAnimationFrame(tick)
        }
        const session = sessionRef.current
        if (!session || session.target !== target) return
        const visibility = typeof document === 'undefined' ? 'visible' : document.visibilityState
        const videoTrack = stream.getVideoTracks()[0]
        if (!videoTrack || videoTrack.readyState === 'ended') {
          endSource()
          return
        }
        if (session.success) { schedule(); return }
        if (!canProcessVideoFrame(lifecycleRef.current, generation, {
          visibility,
          readyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          track: videoTrack,
        })) {
          interrupt()
          schedule()
          return
        }
        const mediaTime = video.currentTime
        const unchangedMedia = mediaTime === previousMediaTime
        if (hasCoachObservationGap(previousObservationAt, frameTime, MAX_OBSERVATION_GAP)
          || (previousMediaTime !== null && mediaTime < previousMediaTime)) {
          interrupt()
        }
        if (!Number.isFinite(mediaTime) || unchangedMedia) {
          schedule()
          return
        }
        if (frameTime - lastFrameAtRef.current < FRAME_INTERVAL) {
          schedule()
          return
        }
        lastFrameAtRef.current = frameTime
        previousObservationAt = frameTime
        previousMediaTime = mediaTime
        interrupted = false

        let detected: HandPoint[] = []
        try {
          const result = landmarker.detectForVideo(video, performance.now())
          const firstHand = result.landmarks[0]
          if (firstHand?.length === 21) {
            detected = firstHand.map((point) => ({ x: point.x, y: point.y, z: point.z }))
          }
        } catch {
          interrupt()
          if (isCurrent()) setError('视频手形分析暂时失败，正在重试')
          schedule()
          return
        }
        if (!isCurrent()) return
        setError(null)
        const now = performance.now()
        const width = video.videoWidth
        const height = video.videoHeight
        const requiredDuration = target.holdDuration ?? MIN_STABLE_DURATION
        const requiredFrames = target.holdDuration === undefined
          ? REQUIRED_STABLE_FRAMES
          : Math.max(1, Math.ceil(target.holdDuration / FRAME_INTERVAL))
        const frame = processCoachFrame({
          source: 'camera',
          target,
          session,
          landmarks: detected,
          now,
          width,
          height,
          requiredFrames,
          requiredDuration,
        })
        Object.assign(session, frame.session)
        const currentAttempt = attemptRef.current
        if (currentAttempt) setFeedback({ ...frame.feedback, attempt: currentAttempt })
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

  const analyzeSample = useCallback(async (image: HTMLImageElement, target: CoachTarget, attempt: PracticeAttempt) => {
    attemptRef.current = attempt
    const session = beginCameraSession(lifecycleRef.current)
    lifecycleRef.current = session.state
    const generation = session.generation
    clearCameraResources()
    sessionRef.current = null
    setCameraStatus('idle')
    setFeedback(null)
    setError(null)
    setIsSampleLoading(true)
    const isCurrent = () => mountedRef.current && isCameraCallbackCurrent(lifecycleRef.current, generation)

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
      const landmarks = (result.landmarks[0] ?? []).map((point) => ({ x: point.x, y: point.y, z: point.z }))
      const observation = inspectHandObservation(landmarks, width, height)
      if (observation !== 'observable') {
        setFeedback({ ...insufficientObservationFeedback('sample', observation, width, height, target.motion === undefined), attempt })
        return
      }
      const evaluation = evaluateHandShape(landmarks, target)
      const minimumScore = target.minimumScore ?? 80
      const meetsTarget = evaluation.matched && evaluation.score >= minimumScore
      setFeedback({
        attempt,
        observation: 'observable',
        source: 'sample',
        status: meetsTarget ? 'success' : 'adjust',
        title: meetsTarget ? '手形匹配' : evaluation.matched ? '接近目标，再精准一点' : '试着调整手形',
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

  const resetFeedback = useCallback((attempt: PracticeAttempt) => {
    attemptRef.current = attempt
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
