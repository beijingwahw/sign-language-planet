import { BookOpenCheck, Brain, CalendarCheck, Check, Hand, Sparkles, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import HandIllustration from './HandIllustration'
import { SectionHeader } from './Ui'
import { useLearning } from '../context/learning-context'
import { getLesson, LESSONS } from '../data/lessons'
import { getLearningPath } from '../lib/learningPath'
import type { PathStepId } from '../lib/learningPath'

const STEP_ICONS: Record<PathStepId, LucideIcon> = {
  lesson: BookOpenCheck,
  quiz: Brain,
  practice: Hand,
  review: CalendarCheck,
}

export default function LearningPath() {
  const { progress } = useLearning()
  const { steps, nextAction } = getLearningPath(progress)
  const lesson = getLesson(nextAction.lessonId) ?? LESSONS[0]
  const currentStep = steps.findIndex((step) => step.current)
  const displayStep = currentStep === -1 ? steps.length : currentStep + 1

  return (
    <section className="continue-section learning-path-section">
      <SectionHeader title="你的下一步" description="根据真实学习记录，给你一点小建议" link={nextAction.to} linkLabel={nextAction.cta} />
      <Link to={nextAction.to} className={`continue-card theme-${lesson.theme}`}>
        <div className="continue-card-copy">
          <div className="continue-label"><Sparkles size={15} />为你推荐<span>·</span>第 {displayStep} / 4 步</div>
          <h3>{nextAction.title}</h3>
          <p>{nextAction.description}</p>
          <div className="continue-meta"><span><Target size={15} />{lesson.category}</span><span><Hand size={15} />{lesson.shapeLabel}</span></div>
        </div>
        <div className="continue-art"><HandIllustration shape={lesson.shape} showMotion={lesson.motion !== undefined} motion={lesson.motion} /></div>
      </Link>
      <ol className="learning-steps" aria-label="学习阶段">
        {steps.map((step) => {
          const Icon = STEP_ICONS[step.id]
          return (
            <li key={step.id} className={`${step.done ? 'done' : ''} ${step.current ? 'current' : ''}`} aria-label={`${step.title}：${step.done ? '已完成' : step.current ? '当前建议' : '未开始'}`}>
              <span>{step.done ? <Check size={15} /> : <Icon size={15} />}</span>
              <div><strong>{step.title}</strong><small>{step.caption}</small></div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
