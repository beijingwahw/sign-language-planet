import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Gauge,
  Hand,
  Keyboard,
  Lightbulb,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Share2,
  Sparkles,
} from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import HandIllustration from '../components/HandIllustration'
import LessonNotes from '../components/LessonNotes'
import LessonQuiz from '../components/LessonQuiz'
import LessonTrust from '../components/LessonTrust'
import StepRecall from '../components/StepRecall'
import { useAccessibility } from '../context/accessibility-context'
import { useLearning } from '../context/learning-context'
import { getLesson, LESSONS } from '../data/lessons'

export default function LessonDetail() {
  const { lessonId } = useParams()
  const lesson = getLesson(lessonId)
  const { progress, toggleFavorite, completeLesson, setLastLesson } = useLearning()
  const { preferences, updatePreferences, allowsAnimation } = useAccessibility()
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [autoPlaying, setAutoPlaying] = useState(false)
  const [recallActive, setRecallActive] = useState(false)
  const [shareNotice, setShareNotice] = useState<string | null>(null)
  const hasMotion = lesson?.motion !== undefined
  const stepCount = lesson?.steps.length ?? 0
  const isAutoPlaying = autoPlaying && allowsAnimation

  useEffect(() => {
    if (!autoPlaying || !allowsAnimation || !lesson) return
    const timer = window.setTimeout(() => {
      if (step >= stepCount - 1) {
        setAutoPlaying(false)
        return
      }
      setStep(step + 1)
    }, 4000 / preferences.demoSpeed)
    return () => window.clearTimeout(timer)
  }, [autoPlaying, allowsAnimation, lesson, preferences.demoSpeed, step, stepCount])

  useEffect(() => {
    if (!lesson) return
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (recallActive || document.querySelector('dialog[open]')) return
      const target = event.target as HTMLElement | null
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setAutoPlaying(false)
        setStep((current) => Math.min(stepCount - 1, current + 1))
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setAutoPlaying(false)
        setStep((current) => Math.max(0, current - 1))
      } else if (event.key === ' ' && hasMotion && allowsAnimation && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') {
        event.preventDefault()
        setPlaying((current) => !current)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lesson, allowsAnimation, hasMotion, stepCount, recallActive])

  if (!lesson) return <Navigate to="/lessons" replace />

  const isComplete = progress.completed.includes(lesson.id)
  const isFavorite = progress.favorites.includes(lesson.id)
  const currentIndex = LESSONS.findIndex((item) => item.id === lesson.id)
  const previousLesson = LESSONS[currentIndex - 1]
  const nextLesson = LESSONS[currentIndex + 1]
  const currentStep = lesson.steps[step]

  function selectStep(index: number) {
    setAutoPlaying(false)
    setStep(index)
    setLastLesson(lessonId ?? 'hello')
  }

  function previousStep() {
    setAutoPlaying(false)
    setStep((current) => Math.max(0, current - 1))
  }

  function nextStep() {
    setAutoPlaying(false)
    setStep((current) => Math.min(stepCount - 1, current + 1))
  }

  async function shareLesson() {
    if (!lesson) return
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: `手语星球 · ${lesson.title}`, text: lesson.subtitle, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareNotice('课程链接已复制')
      window.setTimeout(() => setShareNotice(null), 2400)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setShareNotice('暂时无法分享，请复制浏览器地址')
      window.setTimeout(() => setShareNotice(null), 3000)
    }
  }

  function toggleAutoPlaying() {
    if (!allowsAnimation) return
    setAutoPlaying((current) => !current)
    if (!autoPlaying && step === stepCount - 1) setStep(0)
  }

  return (
    <div className="lesson-detail-page">
      <nav className="breadcrumb" aria-label="面包屑"><Link to="/lessons">手语课堂</Link><ChevronRight size={14} /><span>{lesson.category}</span><ChevronRight size={14} /><strong>{lesson.title}</strong></nav>
      <div className="lesson-detail-heading">
        <div><Link to="/lessons" className="back-link"><ArrowLeft size={17} />返回课程</Link><h1>{lesson.title}<span className="lesson-title-dot">.</span></h1><p>{lesson.subtitle}</p></div>
        <div className="lesson-heading-actions"><button className="button button-secondary share-detail-button" type="button" onClick={() => void shareLesson()}><Share2 size={17} />分享</button><button className={`button button-secondary favorite-detail-button ${isFavorite ? 'is-favorite' : ''}`} aria-pressed={isFavorite} onClick={() => toggleFavorite(lesson.id)}><Bookmark size={18} fill={isFavorite ? 'currentColor' : 'none'} />{isFavorite ? '已收藏' : '收藏课程'}</button></div>
      </div>

      {shareNotice && <p className="share-notice" role="status">{shareNotice}</p>}

      <div className="lesson-detail-grid">
        <section className={`lesson-demo theme-${lesson.theme}`}>
          <div className="demo-topline"><span className="demo-badge"><Play size={13} fill="currentColor" />{recallActive ? '分步回忆' : '动作示范'}</span><span>{recallActive ? '自愿练习 · 不计分' : '手形示意图'}</span></div>
          <button type="button" className="button button-secondary step-recall-toggle" aria-expanded={recallActive} onClick={() => { setAutoPlaying(false); setRecallActive((active) => !active) }}>{recallActive ? '返回动作示范' : '试试分步回忆'}</button>
          {recallActive ? <StepRecall key={lesson.id} lesson={lesson} /> : <>
          <div className="demo-stage">
            <span className="demo-decoration demo-decoration-left">{lesson.category}</span>
            <HandIllustration shape={lesson.shape} playing={playing && hasMotion && allowsAnimation} playbackControlled={hasMotion && allowsAnimation} showMotion={hasMotion} motion={lesson.motion} />
            {hasMotion && <button className="demo-play-control" disabled={!allowsAnimation} onClick={() => setPlaying((value) => !value)} aria-label={!allowsAnimation ? '已减少动画' : playing ? '暂停示范' : '播放示范'} title={!allowsAnimation ? '已减少动画' : playing ? '暂停示范' : '播放示范'}>{playing && allowsAnimation ? <Pause size={19} /> : <Play size={19} />}</button>}
            <span className="demo-stage-label">{lesson.shapeLabel}</span>
          </div>
          <div className="demo-toolbar">
            <label className="demo-speed-control"><Gauge size={15} /><span>示范速度</span><select aria-label="示范速度" value={preferences.demoSpeed} onChange={(event) => updatePreferences({ demoSpeed: Number(event.target.value) as typeof preferences.demoSpeed })}><option value={0.75}>0.75×</option><option value={1}>1×</option><option value={1.5}>1.5×</option></select></label>
            <button className="auto-step-button" aria-pressed={isAutoPlaying} disabled={!allowsAnimation} onClick={toggleAutoPlaying}>{isAutoPlaying ? <Pause size={14} /> : <Play size={14} />}{isAutoPlaying ? '暂停分步' : '自动分步'}</button>
          </div>
          {!allowsAnimation && <p className="motion-note"><Pause size={12} />已减少动画，可手动分步学习</p>}
          {isAutoPlaying && <div className="auto-step-status"><span>自动分步中</span><div className="auto-step-progress" aria-hidden="true"><span style={{ width: `${(step + 1) / lesson.steps.length * 100}%` }} /></div><span>{step + 1}/{lesson.steps.length}</span></div>}
          <div className="demo-steps" role="group" aria-label="动作步骤">
            {lesson.steps.map((item, index) => (
              <button key={item.title} className={step === index ? 'active' : ''} aria-pressed={step === index} aria-current={step === index ? 'step' : undefined} onClick={() => selectStep(index)}>
                <span>{step > index ? <Check size={14} /> : index + 1}</span><small>第 {index + 1} 步</small><strong>{item.title}</strong>
              </button>
            ))}
          </div>
          <div className="demo-step-description" aria-live="polite"><span>0{step + 1}</span><p>{currentStep.description}</p></div>
          <div className="demo-navigation">
            <button className="text-button" disabled={step === 0} onClick={previousStep}><ChevronLeft size={17} />上一步</button>
            <span>{step + 1} / {lesson.steps.length}</span>
            {step < lesson.steps.length - 1 ? <button className="text-button" onClick={nextStep}>下一步<ChevronRight size={17} /></button> : <button className="text-button" onClick={() => selectStep(0)}><RotateCcw size={16} />再看一遍</button>}
          </div>
          <div className="keyboard-hint"><Keyboard size={14} /><span>← → 切换步骤{hasMotion && allowsAnimation ? ' · 空格播放/暂停' : ''}</span></div>
          </>}
        </section>

        <aside className="lesson-info-panel">
          <div className="lesson-info-meta"><span className="pill pill-mint">{lesson.level}</span><span><Clock3 size={15} />约 {lesson.duration} 分钟</span><span><Hand size={15} />单手练习</span></div>
          <h2>认识这个手势</h2>
          <p className="lesson-description">{lesson.description}</p>
          <div className="lesson-tip"><Lightbulb size={20} /><div><h3>练习小提示</h3><p>{lesson.tip}</p></div></div>
          <div className="lesson-checklist"><h3>这节课，你会学到</h3><span><Check size={15} />{lesson.shapeLabel}的手形要点</span><span><Check size={15} />自然、清晰的动作表达</span><span><Check size={15} />在 AI 指导下独立练习</span></div>
          {isComplete && <div className="completion-notice" role="status"><CheckCircle2 size={19} /><span>已完成本课，随时可以回来复习</span></div>}
          <div className="lesson-info-actions">
            <Link to={`/practice?lesson=${lesson.id}`} className="button button-primary button-full" onClick={() => setLastLesson(lesson.id)}><Sparkles size={18} />去 AI 练习<ArrowRight size={17} /></Link>
            <button className={`button button-full ${isComplete ? 'button-secondary' : 'button-quiet'}`} onClick={() => completeLesson(lesson.id)} disabled={isComplete}><Check size={17} />{isComplete ? '本课已完成' : '我学会了，完成本课'}</button>
          </div>
          <p className="lesson-privacy-note"><ShieldCheck size={14} />AI 练习时，影像仅在本地处理</p>
        </aside>
      </div>

      <LessonTrust lesson={lesson} />

      <div className="lesson-context-grid">
        <section className="lesson-context-card card">
          <div className="lesson-scenario"><span className="lesson-scenario-icon"><MessageSquareText size={21} /></span><div><h3>什么时候用</h3><p className="scenario-text">{lesson.scenario}</p></div></div>
          <details className="mistakes-details">
            <summary><AlertTriangle size={16} />常见错误与纠正<ChevronDown size={15} /></summary>
            <ul>{lesson.mistakes.map((item) => <li key={item.wrong}>{item.wrong}<span className="mistake-correction">纠正：{item.correction}</span></li>)}</ul>
          </details>
        </section>
        <LessonQuiz lesson={lesson} />
      </div>

      <LessonNotes lesson={lesson} />

      <div className="lesson-bottom-navigation">
        {previousLesson ? <Link to={`/lesson/${previousLesson.id}`}><ChevronLeft size={18} /><span><small>上一课</small><strong>{previousLesson.title}</strong></span></Link> : <span />}
        {nextLesson ? <Link to={`/lesson/${nextLesson.id}`} className="next-lesson"><span><small>下一课</small><strong>{nextLesson.title}</strong></span><ChevronRight size={18} /></Link> : <Link to="/lessons" className="next-lesson"><span><small>已完成全部课程浏览</small><strong>返回课程列表</strong></span><ChevronRight size={18} /></Link>}
      </div>
      <p className="lesson-disclaimer">动作图解用于入门学习。手语可能因地区和社群而异，且完整手语还包括表情、口形与身体姿态。</p>
    </div>
  )
}
