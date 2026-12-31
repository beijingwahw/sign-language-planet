import { useEffect, useReducer, useRef } from 'react'
import type { Lesson } from '../data/lessons'
import { createStepRecall, reduceStepRecall } from '../lib/stepRecall'

interface StepRecallProps {
  lesson: Lesson
}

export default function StepRecall({ lesson }: StepRecallProps) {
  const [state, dispatch] = useReducer(reduceStepRecall, lesson.steps.length, createStepRecall)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [state.phase, state.stepIndex])

  const step = lesson.steps[state.stepIndex]
  return (
    <div className="step-recall-panel" role="region" aria-label="动作步骤回忆练习">
      <p className="step-recall-progress">{state.phase === 'complete' ? '回忆结束' : `第 ${state.stepIndex + 1} / ${state.stepCount} 步`}</p>
      {state.phase === 'complete' ? (
        <>
          <h3 ref={headingRef} tabIndex={-1}>完成这轮回忆</h3>
          <p>自评记住 {state.remembered} 步，想再复习 {state.again} 步。可以返回示范再看一遍。</p>
          <p className="step-recall-note">这只是本轮自评，不会改变课程完成状态或 AI 练习成绩。</p>
        </>
      ) : state.phase === 'recall' ? (
        <>
          <h3 ref={headingRef} tabIndex={-1}>试着想起这一步</h3>
          <p>先在心里回想或自己做出“{lesson.title}”的第 {state.stepIndex + 1} 步。不需要摄像头，准备好后再看答案；也可以直接揭示，不必勉强。</p>
          <button type="button" className="button button-primary button-full" onClick={() => dispatch({ type: 'reveal' })}>揭示这一步</button>
        </>
      ) : (
        <>
          <h3 ref={headingRef} tabIndex={-1}>{step.title}</h3>
          <p>{step.description}</p>
          <p className="step-recall-note">和你刚才想的一样吗？</p>
          <div className="step-recall-ratings" role="group" aria-label="本步自评">
            <button type="button" className="button button-secondary" onClick={() => dispatch({ type: 'rate', rating: 'again' })}>想再复习</button>
            <button type="button" className="button button-primary" onClick={() => dispatch({ type: 'rate', rating: 'remembered' })}>已经想起来</button>
          </div>
        </>
      )}
    </div>
  )
}
