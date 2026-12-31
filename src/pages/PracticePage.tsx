import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ChevronDown,
  FlipHorizontal2,
  Hand,
  Image as ImageIcon,
  Info,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Pause,
  Repeat2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
  Upload,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import HandIllustration from '../components/HandIllustration'
import HandOverlay from '../components/HandOverlay'
import LessonContextCue from '../components/LessonContextCue'
import Modal from '../components/Modal'
import CoachAnnouncement from '../components/practice/CoachAnnouncement'
import PracticeSettings from '../components/practice/PracticeSettings'
import PracticeSessionSummary from '../components/practice/PracticeSessionSummary'
import { PageHeading } from '../components/Ui'
import { useLearning } from '../context/learning-context'
import { getLesson, LESSONS } from '../data/lessons'
import type { Lesson } from '../data/lessons'
import { useHandCoach } from '../hooks/useHandCoach'
import { usePracticePreferences } from '../hooks/usePracticePreferences'
import { FINGER_LABELS, TARGET_SHAPES } from '../lib/handAnalysis'
import type { FingerName, PracticeAttempt } from '../types/coach'
import { PRACTICE_DIFFICULTIES } from '../types/practice'
import { MOTION_TEXT } from '../lib/motion'
import { classifyCoachFeedback } from '../lib/coachEvidence'
import { describeCoachAnnouncement } from '../lib/coachAnnouncement'
import { eligibleAttemptRecord, settlePhotoRead } from '../lib/practiceEvidence'
import { addGroupMatch, settleGroupMatch, summarizeGroup, type GroupMatch } from '../lib/practiceGroup'

const FINGERS: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky']
const MAX_PHOTO_SIZE = 10 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export default function PracticePage() {
  const [params, setParams] = useSearchParams()
  const lesson = getLesson(params.get('lesson') ?? 'hello') ?? LESSONS[0]
  return <PracticeSession key={lesson.id} lesson={lesson} onChangeLesson={(id) => setParams({ lesson: id })} />
}

function PracticeSession({ lesson, onChangeLesson }: { lesson: Lesson; onChangeLesson: (id: string) => void }) {
  const { recordPractice } = useLearning()
  const { preferences, updatePreferences } = usePracticePreferences()
  const {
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
  } = useHandCoach()
  const [mode, setMode] = useState<'camera' | 'sample'>('camera')
  const [imageKind, setImageKind] = useState<'official' | 'photo'>('official')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [isPhotoReading, setIsPhotoReading] = useState(false)
  const [showCameraInfo, setShowCameraInfo] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [groupMatches, setGroupMatches] = useState<readonly GroupMatch[]>([])
  const [showSummary, setShowSummary] = useState(false)
  const [recordStatus, setRecordStatus] = useState<'pending' | 'saved' | 'session' | null>(null)
  const sampleImageRef = useRef<HTMLImageElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const photoUrlRef = useRef<string | null>(null)
  const photoRequestRef = useRef(0)
  const recordedRef = useRef<PracticeAttempt | null>(null)
  const activeAttemptRef = useRef<PracticeAttempt | null>(null)
  const attemptCounterRef = useRef(0)
  const isCameraBusy = cameraStatus === 'requesting' || cameraStatus === 'active'
  const isImageBusy = isSampleLoading || isPhotoReading
  const hasCameraError = cameraStatus === 'denied' || cameraStatus === 'unavailable' || cameraStatus === 'error'
  const difficulty = PRACTICE_DIFFICULTIES[preferences.difficulty]
  const motionText = lesson.motion ? MOTION_TEXT[lesson.motion] : null
  const { scores: sessionScores, unconfirmedCount } = summarizeGroup(groupMatches, preferences.repeatGoal)
  const completedReps = sessionScores.length
  const isGroupComplete = completedReps >= preferences.repeatGoal && completedReps > 0
  const coachTarget = {
    shape: lesson.shape,
    motion: lesson.motion,
    minimumScore: difficulty.minimumScore,
    holdDuration: difficulty.holdDuration,
  }

  const clearPhoto = useCallback(() => {
    photoRequestRef.current += 1
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
    photoUrlRef.current = null
    setPhotoUrl(null)
  }, [])

  useEffect(() => {
    return () => {
      activeAttemptRef.current = null
      photoRequestRef.current += 1
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
      photoUrlRef.current = null
    }
  }, [])

  useEffect(() => {
    const result = eligibleAttemptRecord(feedback, activeAttemptRef.current, lesson.id, recordedRef.current)
    if (!result) return
    recordedRef.current = result.attempt
    setRecordStatus('pending')
    if (result.source === 'camera') setGroupMatches((matches) => addGroupMatch(matches, result.attempt, result.score))
    const settle = (saved: boolean) => {
      if (result.source === 'camera') setGroupMatches((matches) => settleGroupMatch(matches, result.attempt, saved))
      if (activeAttemptRef.current === result.attempt) setRecordStatus(saved ? 'saved' : 'session')
    }
    void recordPractice(result.attempt.lessonId, result.score, result.source).then(settle, () => settle(false))
  }, [feedback, lesson.id, recordPractice])

  function beginAttempt(kind: PracticeAttempt['kind']): PracticeAttempt {
    const attempt = { lessonId: lesson.id, id: ++attemptCounterRef.current, kind }
    activeAttemptRef.current = attempt
    setRecordStatus(null)
    return attempt
  }

  function resetSession() {
    activeAttemptRef.current = null
    recordedRef.current = null
    setGroupMatches([])
    setShowSummary(false)
  }

  function changeLesson(lessonId: string) {
    stopCamera()
    clearPhoto()
    resetSession()
    setPhotoError(null)
    setIsPhotoReading(false)
    setImageKind('official')
    setMode('camera')
    onChangeLesson(lessonId)
  }

  function prepareCamera() {
    setShowCameraInfo(true)
  }

  function confirmCamera() {
    stopCamera()
    clearPhoto()
    resetSession()
    setPhotoError(null)
    setIsPhotoReading(false)
    setImageKind('official')
    setMode('camera')
    setShowCameraInfo(false)
    void startCamera(coachTarget, beginAttempt('camera'))
  }

  function handleStop() {
    activeAttemptRef.current = null
    stopCamera()
    recordedRef.current = null
    setMode('camera')
  }

  function finishSession() {
    handleStop()
    setShowSummary(true)
  }

  function nextRepetition() {
    recordedRef.current = null
    resetFeedback(beginAttempt('camera'))
  }

  function restartGroup() {
    resetSession()
    prepareCamera()
  }

  function runSample() {
    const image = sampleImageRef.current
    if (!image) return
    stopCamera()
    clearPhoto()
    resetSession()
    setPhotoError(null)
    setIsPhotoReading(false)
    setImageKind('official')
    setMode('sample')
    void analyzeSample(image, coachTarget, beginAttempt('official'))
  }

  function openPhotoPicker() {
    photoInputRef.current?.click()
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError('图片格式不支持，请选择 JPG、PNG 或 WebP 图片')
      return
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setPhotoError('图片超过 10MB，请选择较小的图片后再试')
      return
    }

    stopCamera()
    clearPhoto()
    resetSession()
    setPhotoError(null)
    setImageKind('photo')
    setMode('sample')
    setIsPhotoReading(true)
    const attempt = beginAttempt('photo')
    const requestId = photoRequestRef.current
    const url = URL.createObjectURL(file)
    photoUrlRef.current = url
    setPhotoUrl(url)

    try {
      const image = new window.Image()
      image.src = url
      await image.decode()
      if (photoRequestRef.current !== requestId || activeAttemptRef.current !== attempt) return
      await analyzeSample(image, coachTarget, attempt)
    } catch {
      settlePhotoRead(requestId, photoRequestRef.current, () => setIsPhotoReading(false), () => {
        clearPhoto()
        setImageKind('official')
        setMode('camera')
        setPhotoError('无法读取这张图片，请选择未损坏的 JPG、PNG 或 WebP 图片')
      })
    } finally {
      settlePhotoRead(requestId, photoRequestRef.current, () => setIsPhotoReading(false))
    }
  }

  const evidence = classifyCoachFeedback(feedback)
  const statusTitle = isImageBusy
    ? '正在分析图片'
    : modelStatus === 'loading' && mode === 'camera'
      ? '正在准备本地 AI 模型'
      : cameraStatus === 'requesting'
        ? '等待摄像头授权'
        : feedback?.title ?? '准备好，就开始吧'
  const statusDetail = isImageBusy
    ? imageKind === 'photo' ? '本地照片只在当前设备读取，不会上传' : '首次加载需要一点时间，分析在本机完成'
    : modelStatus === 'loading' && mode === 'camera'
      ? '模型只在本地运行，不需要上传画面'
      : feedback?.detail ?? '先看示范，再让 AI 陪你练习'
  const previewUrl = imageKind === 'photo' && photoUrl ? photoUrl : `${import.meta.env.BASE_URL}examples/thumbs-up.jpg`

  return (
    <div className="practice-page">
      <PageHeading
        eyebrow="AI 练习室 · 你的私人手形教练"
        title="看见动作，练得更自信"
        description="跟着示范做手势，AI 会观察手部关键点，给你细致、即时的反馈。"
        action={<button className="button button-secondary practice-settings-button" onClick={() => setShowSettings(true)} disabled={isImageBusy}><SlidersHorizontal size={17} />练习设置</button>}
      />
      <div className="practice-target-bar">
        <div className="practice-target-select"><span className={`mini-hand theme-${lesson.theme}`}><HandIllustration shape={lesson.shape} /></span><div><span>本次练习目标</span><label><select value={lesson.id} onChange={(event) => changeLesson(event.target.value)} disabled={isCameraBusy || isImageBusy} aria-label="选择练习课程">{LESSONS.map((item) => <option value={item.id} key={item.id}>{item.title} · {item.shapeLabel}</option>)}</select><ChevronDown size={17} /></label></div></div>
        <div className="practice-target-meta">
          <span><Target size={16} />{difficulty.label} · {difficulty.minimumScore} 分</span>
          {motionText && <span><Hand size={16} />需要{motionText.hint}</span>}
          <span><Repeat2 size={16} />{completedReps}/{preferences.repeatGoal} 次</span>
          <Link to={`/lesson/${lesson.id}`}>复习示范<ArrowRight size={15} /></Link>
        </div>
      </div>

      <LessonContextCue lesson={lesson} />

      {showSummary ? <PracticeSessionSummary scores={sessionScores} unconfirmedCount={unconfirmedCount} onRestart={restartGroup} /> : (
        <div className="practice-layout">
          <section className="camera-card">
            <div className="camera-card-header">
              <div><span className={`live-dot ${cameraStatus === 'active' ? 'active' : ''}`} /><strong>{mode === 'sample' ? imageKind === 'photo' ? '本地照片分析' : '官方示例分析' : cameraStatus === 'active' ? '实时手势画面' : '摄像头练习'}</strong></div>
              <div className="camera-header-actions">
                {mode === 'camera' && <button className={`mirror-button ${preferences.mirror ? 'active' : ''}`} aria-pressed={preferences.mirror} onClick={() => updatePreferences({ mirror: !preferences.mirror })}><FlipHorizontal2 size={14} />镜像{preferences.mirror ? '开' : '关'}</button>}
                <span className="camera-local-label"><LockKeyhole size={13} />{mode === 'sample' ? imageKind === 'photo' ? '本地读取 · 不上传' : '官方示例素材' : '画面不会离开本机'}</span>
              </div>
            </div>
            <div className={`camera-stage ${mode === 'sample' ? 'sample-mode' : ''}`}>
              <video ref={videoRef} className={`camera-video ${mode === 'camera' && cameraStatus === 'active' ? 'is-visible' : ''}`} style={{ transform: preferences.mirror ? 'scaleX(-1)' : 'none' }} muted playsInline autoPlay aria-label="摄像头实时画面" />
              {mode === 'sample' && <div className="sample-image-frame"><img src={previewUrl} alt={imageKind === 'photo' ? '用户选择的本地练习照片，仅在当前页面显示' : 'MediaPipe 官方示例：一人竖起大拇指'} /></div>}
              {feedback && feedback.landmarks.length > 0 && feedback.source === mode && <HandOverlay landmarks={feedback.landmarks} width={feedback.width} height={feedback.height} mirrored={mode === 'camera' && preferences.mirror} />}

              {mode === 'camera' && cameraStatus === 'idle' && (
                <div className="camera-empty">
                  <div className="camera-empty-hand"><HandIllustration shape={lesson.shape} showMotion={lesson.motion !== undefined} motion={lesson.motion} /><span className="scan-line" /></div>
                  <span className="camera-empty-badge"><Sparkles size={14} />AI 手部关键点识别</span>
                  <h2>准备好你的手，开始练习吧</h2>
                  <p>保持光线充足，将一只手完整放入画面。</p>
                  <button className="button button-primary" onClick={prepareCamera}><Camera size={18} />开启摄像头练习</button>
                  <span className="camera-consent-note">点击后先查看隐私说明，再请求摄像头权限</span>
                </div>
              )}
              {mode === 'camera' && cameraStatus === 'requesting' && <div className="camera-loading"><LoaderCircle className="spin" size={35} /><h2>正在连接摄像头</h2><p>请在浏览器提示中允许访问摄像头</p><button className="button button-secondary" onClick={handleStop}>取消</button></div>}
              {mode === 'camera' && hasCameraError && (
                <div className="camera-empty camera-error-state"><span className="camera-error-icon"><CameraOff size={32} /></span><h2>{modelStatus === 'error' ? 'AI 暂时无法启动' : '摄像头暂时不可用'}</h2><p role="alert">{error}</p><button className="button button-primary" onClick={prepareCamera}><RotateCcw size={17} />重新尝试</button><button className="text-button" onClick={openPhotoPicker}><Upload size={15} />使用本地照片练习</button><Link className="text-button" to={`/lesson/${lesson.id}`}>无需 AI，返回课程示范<ArrowRight size={15} /></Link></div>
              )}
              {mode === 'sample' && isImageBusy && <div className="sample-loading"><LoaderCircle className="spin" size={24} /><span>{imageKind === 'photo' ? '正在本地读取并分析照片…' : '本地模型正在分析真实图片…'}</span></div>}
              {mode === 'camera' && cameraStatus === 'active' && (
                <><div className="camera-top-status"><span className="live-dot active" />{modelStatus === 'loading' ? 'AI 模型加载中…' : 'AI 实时分析中'}</div><div className="camera-target-hint"><span>目标</span>{lesson.title} · {difficulty.minimumScore} 分</div><button className="camera-stop-button" onClick={handleStop}><Square size={14} fill="currentColor" />停止练习</button><div className="camera-guide-corner top-left" /><div className="camera-guide-corner top-right" /><div className="camera-guide-corner bottom-left" /><div className="camera-guide-corner bottom-right" /></>
              )}
            </div>
            <div className="camera-controls">
              <div className="camera-control-copy"><ShieldCheck size={19} /><span><strong>{cameraStatus === 'active' ? '摄像头正在使用' : cameraStatus === 'requesting' ? '等待摄像头授权' : '摄像头已关闭'}</strong><small>{cameraStatus === 'active' ? '停止或离开页面会立即断开画面' : cameraStatus === 'requesting' ? '可以取消等待，改看示例或使用照片' : '图片也不会上传或保存'}</small></span></div>
              <div className="camera-control-buttons">
                {cameraStatus === 'active' ? <button className="button button-secondary" onClick={handleStop}><Pause size={17} />停止</button> : cameraStatus === 'requesting' ? <button className="button button-secondary" onClick={handleStop}><Square size={15} />取消</button> : <button className="button button-primary" onClick={prepareCamera}><Camera size={17} />{hasCameraError ? '重试摄像头' : '开始练习'}</button>}
                <button className="button button-secondary" onClick={runSample} disabled={isImageBusy}><ImageIcon size={17} />示例</button>
                <button className="button button-secondary" onClick={openPhotoPicker} disabled={isImageBusy}>{isPhotoReading ? <LoaderCircle size={17} className="spin" /> : <Upload size={17} />}照片</button>
              </div>
            </div>
            <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="photo-input" aria-label="选择本地练习照片" onChange={handlePhoto} hidden />
            {photoError && <div className="practice-error" role="alert"><Info size={18} /><span>{photoError}</span><button onClick={openPhotoPicker}>重新选择</button></div>}
            {error && !hasCameraError && <div className="practice-error" role="alert"><Info size={18} /><span>{error}</span>{modelStatus === 'error' && <button onClick={imageKind === 'photo' ? openPhotoPicker : runSample}>{imageKind === 'photo' ? '重新选择' : '重试'}</button>}</div>}
            <div className="camera-card-footer"><span><Info size={14} />AI 评估基础手形{motionText ? `与${motionText.action}动作` : ''}，不是手语翻译</span>{mode === 'sample' && (imageKind === 'official' ? <a href="https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer" target="_blank" rel="noreferrer">示例来源：MediaPipe<ArrowRight size={13} /></a> : <span>照片只在当前页面使用，不保存</span>)}</div>
            {error && !hasCameraError && <div className="practice-no-ai"><Link className="text-link" to={`/lesson/${lesson.id}`}>不使用 AI，继续学习课程示范<ArrowRight size={15} /></Link></div>}
          </section>

          <aside className="coach-panel">
            <div className="coach-panel-heading"><span className="coach-avatar"><Sparkles size={22} /></span><div><h2>AI 手形教练</h2><p>细致观察，陪你慢慢练</p></div><span className={`coach-status ${cameraStatus === 'active' || feedback ? 'online' : ''}`}>{cameraStatus === 'active' ? '指导中' : feedback ? '已分析' : '待开始'}</span></div>
            <div className="coach-reference"><div><span className="eyebrow">对照手形</span><h3>{lesson.title}</h3><p>{lesson.shapeLabel}{motionText ? `，然后${motionText.hint}` : ''}</p><small>{difficulty.label} · ≥{difficulty.minimumScore} 分 · 保持 {(difficulty.holdDuration / 1000).toFixed(1)} 秒</small></div><HandIllustration shape={lesson.shape} showMotion={lesson.motion !== undefined} motion={lesson.motion} /></div>

            <CoachAnnouncement {...describeCoachAnnouncement(feedback, statusTitle, statusDetail, recordStatus, imageKind === 'photo')} />
            <div className={`coach-feedback ${feedback?.status === 'success' ? 'is-success' : ''}`} aria-busy={isImageBusy || modelStatus === 'loading'}>
              <div className="coach-score-row">
                <div className={`score-display ${feedback?.score === null || !feedback ? 'is-empty' : ''}`}><strong>{feedback?.score ?? '—'}</strong><span>{evidence.coaching === 'retry-observation' ? '暂不评分' : mode === 'sample' ? imageKind === 'photo' ? '照片手形匹配' : '示例手形匹配' : `目标 ${difficulty.minimumScore} 分`}</span></div>
                <div className="coach-feedback-copy"><span className={`feedback-status-dot ${feedback?.status ?? ''}`} /><h3>{statusTitle}</h3><p>{statusDetail}</p></div>
              </div>
              {feedback?.source === 'camera' && feedback.matched && <div className="stability-progress"><div><span>{feedback.status === 'success' ? '稳定保持完成' : '稳定保持进度'}</span><strong>{Math.round(feedback.progress * 100)}%</strong></div><progress max={1} value={feedback.progress} aria-label="手形稳定保持进度" /></div>}
              {evidence.coaching !== 'retry-observation' && feedback?.evaluation && <div className="finger-feedback"><span>手指状态 · 目标 / 实际</span><div>{FINGERS.map((finger) => {
                const expected = TARGET_SHAPES[lesson.shape][finger]
                const actual = feedback.evaluation?.fingers[finger] ?? false
                const optional = lesson.shape === 'fist' && finger === 'thumb'
                const mismatch = !optional && expected !== actual
                return <span key={finger} className={`${actual ? 'extended' : ''} ${mismatch ? 'needs-adjustment' : ''}`} aria-label={`${FINGER_LABELS[finger]}：${optional ? '自然即可' : `目标${expected ? '伸展' : '弯曲'}，实际${actual ? '伸展' : '弯曲'}`}`}>{FINGER_LABELS[finger]}<small>{optional ? '自然' : expected ? '应伸' : '应屈'} · {actual ? '实伸' : '实屈'}</small></span>
              })}</div></div>}
            </div>

            {!feedback && !isImageBusy && (
              <div className="coach-getting-started"><h3>这样练，效果更好</h3><div><span>1</span><p><strong>让手完整入镜</strong><small>手部距离镜头约 40–60 厘米</small></p></div><div><span>2</span><p><strong>对照目标手形</strong><small>先看目标与实际手指状态，再调整细节</small></p></div><div><span>3</span><p><strong>保持稳定，跟随反馈</strong><small>{difficulty.description}</small></p></div></div>
            )}
            {evidence.eligibleMatch && feedback?.status === 'success' ? (
              <div className="practice-success"><CheckCircle2 size={22} /><div><h3>{feedback.source === 'camera' ? recordStatus === 'pending' || recordStatus === null ? '本次手形匹配完成' : `第 ${completedReps}/${preferences.repeatGoal} 次练习完成` : imageKind === 'photo' ? '本地照片分析完成' : '官方示例分析完成'}</h3><p>{feedback.source === 'camera' ? recordStatus === 'pending' || recordStatus === null ? '正在记录本次匹配结果…' : recordStatus === 'session' ? '本次匹配的保存尚未确认；请查看学习记录或重试保存。' : '本次基础模型匹配结果已保存，本课已标记为完成；不是手语水平认证。' : imageKind === 'photo' ? recordStatus === 'pending' || recordStatus === null ? '正在记录照片匹配结果…' : recordStatus === 'session' ? '照片匹配结果的保存尚未确认；请查看学习记录或重试保存。' : '照片的匹配结果已保存，图片未保存；不验证稳定保持或动态动作。' : '这是官方示例的模型匹配结果，不会计入你的学习成绩。'}</p></div><button className="text-button" disabled={(feedback.source === 'camera' || imageKind === 'photo') && (recordStatus === 'pending' || recordStatus === null)} onClick={feedback.source === 'camera' ? isGroupComplete ? finishSession : nextRepetition : imageKind === 'photo' ? openPhotoPicker : runSample}><RotateCcw size={15} />{feedback.source === 'camera' ? isGroupComplete ? '查看组练总结' : '下一次练习' : imageKind === 'photo' ? '更换照片' : '再分析一次'}</button></div>
            ) : evidence.coaching === 'retry-observation' ? <div className="coach-suggestions"><h3><Lightbulb size={17} />先让画面可观察</h3><p>当前不能可靠判断手指动作，不代表你做错了。</p><Link className="text-link" to={`/lesson/${lesson.id}`}>查看课程示范<ArrowRight size={15} /></Link></div> : feedback?.evaluation && feedback.evaluation.tips.length > 0 ? (
              <div className="coach-suggestions"><h3><Lightbulb size={17} />试试这样调整</h3>{feedback.evaluation.tips.map((tip) => <p key={tip}><Check size={14} />{tip}</p>)}</div>
            ) : feedback?.status === 'motion' ? <div className="coach-suggestions"><h3><Hand size={17} />加入动作</h3><p><Check size={14} />{motionText?.instruction ?? '保持当前手形'}</p></div> : null}

            <div className="coach-note"><Info size={17} /><p>AI 反馈仅用于基础手形练习，不能识别完整手语句子。光线、角度和遮挡可能影响结果。示例分数不计入个人练习；照片只反映静态手形。</p></div>
          </aside>
        </div>
      )}
      <div className="practice-bottom-note"><ShieldCheck size={18} /><p><strong>放心练习，不必紧张。</strong>这里没有排名，也不会保存你的影像。每一次尝试，都值得肯定。</p><span>支持 7 种基础手形</span></div>
      <img ref={sampleImageRef} src={`${import.meta.env.BASE_URL}examples/thumbs-up.jpg`} alt="" className="sample-preload" aria-hidden="true" />

      {showSettings && <PracticeSettings preferences={preferences} cameraBusy={isCameraBusy} onChange={updatePreferences} onClose={() => setShowSettings(false)} />}
      {showCameraInfo && <Modal title="开启摄像头前，请确认" onClose={() => setShowCameraInfo(false)}><div className="modal-feature-icon"><Camera size={29} /></div><p className="modal-description">接下来浏览器会请求摄像头权限。只有你允许后，实时练习才会开始。</p><div className="camera-privacy-list"><div><ShieldCheck size={20} /><p><strong>仅在本机实时分析</strong><span>画面不会上传，也不会发送给任何 AI 服务。</span></p></div><div><CameraOff size={20} /><p><strong>不拍照，不录像</strong><span>不会把摄像头画面保存到学习记录。</span></p></div><div><Square size={18} /><p><strong>随时可以停止</strong><span>点击停止或离开练习页，立即关闭摄像头。</span></p></div></div><p className="camera-modal-tip"><Lightbulb size={16} />{difficulty.description}。请选择光线充足、背景简单的位置。</p><div className="modal-actions"><button className="button button-secondary" onClick={() => setShowCameraInfo(false)}>暂不使用</button><button className="button button-primary" onClick={confirmCamera}><Camera size={17} />同意并开启摄像头</button></div></Modal>}
    </div>
  )
}
