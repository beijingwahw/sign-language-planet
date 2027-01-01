import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpenCheck, Check, ChevronLeft, Lightbulb, Pause, Play, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAccessibility } from '../context/accessibility-context'
import type { Lesson } from '../data/lessons'
import type { ReviewEntry, ReviewResult } from '../lib/review'
import { getReviewCue } from '../lib/reviewCue'
import HandIllustration from './HandIllustration'
import LessonContextCue from './LessonContextCue'
import Modal from './Modal'

interface ReviewSessionProps {
  lesson: Lesson
  entry: ReviewEntry
  early: boolean
  submitting: boolean
  onClose: () => void
  onOutcome: (outcome: ReviewResult) => void
}

export default function ReviewSession({ lesson, entry, early, submitting, onClose, onOutcome }: ReviewSessionProps) {
  const { allowsAnimation } = useAccessibility()
  const [showAnswer, setShowAnswer] = useState(false)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [cueIndex, setCueIndex] = useState(() => getReviewCue(lesson.id, entry.reviewCount).index)
  const cue = getReviewCue(lesson.id, cueIndex)
  const phaseHeading = useRef<HTMLHeadingElement>(null)
  const previousPhase = useRef(showAnswer)
  useEffect(() => {
    if (showAnswer !== previousPhase.current) phaseHeading.current?.focus()
    previousPhase.current = showAnswer
  }, [showAnswer])

  return (
    <Modal title={`复习 · ${lesson.title}`} onClose={onClose} className="review-session-modal">
      <div className="review-session-progress">
        <span>{showAnswer ? '对照示范，诚实自评' : '不看示范，先回忆试做'}</span>
        <span>{showAnswer ? '2' : '1'} / 2</span>
        <progress max={2} value={showAnswer ? 2 : 1} aria-label="复习流程进度" />
      </div>
      <p className="review-session-context">阶段 {entry.level + 1} · 已复习 {entry.reviewCount} 次{early ? ' · 提前复习' : ''}</p>

      {!showAnswer ? (
        <section aria-label="回忆并试做">
          <div className={`review-recall-prompt theme-${lesson.theme}`}>
            <span className="review-recall-icon"><BookOpenCheck size={25} /></span>
            <div className="review-cue-content" aria-live="polite">
              {cue.context && <p className="review-cue-context"><strong>情境提示 · 辅助回忆</strong><span>{cue.context}</span></p>}
              <h3 ref={phaseHeading} tabIndex={-1}>“{lesson.title}”怎么做？</h3>
              <p>先不看示范，可以在心里回忆，也可以轻松试做一次，不需要摄像头。想不起来就直接看示范。</p>
            </div>
            {cue.total > 1 && <div className="review-cue-controls" role="group" aria-label="选择回忆提示">
              <button type="button" className="button button-secondary" onClick={() => setCueIndex((index) => getReviewCue(lesson.id, index + 1).index)}>换个提示</button>
              <button type="button" className="text-button" aria-pressed={cue.context === null} onClick={() => setCueIndex(0)}>不加情境提示</button>
            </div>}
            <ul>
              <li>手放在什么位置？</li>
              <li>哪些手指伸展，哪些手指弯曲？</li>
              <li>{lesson.motion ? '动作怎样做，需要重复几次？' : '怎样让手形清楚、稳定？'}</li>
            </ul>
          </div>
          <div className="review-session-actions">
            <button className="button button-secondary" onClick={onClose}>稍后再复习</button>
            <button className="button button-primary" onClick={() => setShowAnswer(true)}>试过了，查看示范<ArrowRight size={16} /></button>
          </div>
        </section>
      ) : (
        <section aria-label="查看示范并自评">
          <h3 ref={phaseHeading} tabIndex={-1} className="review-reveal-heading">查看示范，再自评</h3>
          <div className={`review-session-demo theme-${lesson.theme}`}>
            <div className="review-session-hand"><HandIllustration shape={lesson.shape} motion={lesson.motion} showMotion={lesson.motion !== undefined} playing={playing && lesson.motion !== undefined && allowsAnimation} playbackControlled={lesson.motion !== undefined && allowsAnimation} /></div>
            <strong>{lesson.shapeLabel}</strong>
            {lesson.motion && allowsAnimation && <button type="button" className="button button-secondary review-motion-toggle" onClick={() => setPlaying(value => !value)}>{playing ? <Pause size={15} /> : <Play size={15} />}{playing ? '暂停复习示范' : '继续复习示范'}</button>}
          </div>
          <div className="review-session-steps" role="group" aria-label="复习动作步骤">
            {lesson.steps.map((item, index) => <button key={item.title} className={step === index ? 'active' : ''} aria-pressed={step === index} aria-current={step === index ? 'step' : undefined} onClick={() => setStep(index)}><span>{index + 1}</span>{item.title}</button>)}
          </div>
          <p className="review-current-step" aria-live="polite">{lesson.steps[step].description}</p>
          <p className="review-session-motion-note">{lesson.motion && !allowsAnimation ? '已减少动画，可点击步骤逐项对照。' : '慢慢对照，不需要追求动作幅度或速度。'}</p>
          <LessonContextCue lesson={lesson} />
          <div className="review-self-rating"><h3>这次复习感觉怎么样？</h3><p>按自己的真实感受选择。课程名称或情境可能提供线索，这不是独立无提示测验；自评只调整复习计划，不是 AI 对记忆或交流能力的判断。</p></div>
          <div className="review-session-actions">
            <button className="button button-secondary" onClick={() => setShowAnswer(false)}><ChevronLeft size={16} />再试一次</button>
            <button className="button button-quiet" disabled={submitting} onClick={() => onOutcome('again')}><RotateCcw size={15} />还需巩固</button>
            <button className="button button-primary" disabled={submitting} onClick={() => onOutcome('remembered')}><Check size={15} />已经掌握</button>
          </div>
          <Link to={`/lesson/${lesson.id}`} className="review-full-lesson"><Lightbulb size={14} />需要更多讲解？查看完整课程<ArrowRight size={14} /></Link>
        </section>
      )}
      {early && <p className="review-early-note">提前复习也会记录自评，下一次日期从今天重新计算。</p>}
    </Modal>
  )
}
