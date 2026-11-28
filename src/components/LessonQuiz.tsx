import { useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpenCheck, Check, CheckCircle2, CircleHelp, RotateCcw, X } from 'lucide-react'
import type { Lesson } from '../data/lessons'
import { useLearning } from '../context/learning-context'

export default function LessonQuiz({ lesson }: { lesson: Lesson }) {
  const { progress, submitQuiz } = useLearning()
  const [selected, setSelected] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const result = progress.quizResults[lesson.id]
  const isCorrect = selected === lesson.quiz.correctIndex

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (selected === null || checked) return
    setChecked(true)
    submitQuiz(lesson.id, selected)
  }

  function retry() {
    setSelected(null)
    setChecked(false)
  }

  return (
    <section className="quiz-card" id="quiz" aria-labelledby={`quiz-title-${lesson.id}`}>
      <div className="quiz-card-heading">
        <span className="quiz-heading-icon"><BookOpenCheck size={21} /></span>
        <div><p className="eyebrow">主动回忆一下</p><h2 id={`quiz-title-${lesson.id}`}>理解自测</h2></div>
        {result?.passed && <span className="quiz-pass-badge"><CheckCircle2 size={14} />已通过</span>}
      </div>
      <p className="quiz-description">学完动作，再确认一下理解。答错也可以重新尝试。</p>
      <form onSubmit={handleSubmit}>
        <fieldset className="quiz-options">
          <legend>{lesson.quiz.question}</legend>
          {lesson.quiz.options.map((option, index) => {
            const isAnswer = checked && index === lesson.quiz.correctIndex
            const isWrongSelection = checked && selected === index && !isCorrect
            return (
              <label key={option} className={`quiz-option ${selected === index ? 'selected' : ''} ${isAnswer ? 'is-correct' : ''} ${isWrongSelection ? 'is-wrong' : ''}`}>
                <input
                  type="radio"
                  name={`quiz-${lesson.id}`}
                  value={index}
                  checked={selected === index}
                  disabled={checked}
                  onChange={() => setSelected(index)}
                />
                <span>{option}</span>
                {isAnswer && <Check size={16} aria-label="正确答案" />}
                {isWrongSelection && <X size={16} aria-label="你的选择" />}
              </label>
            )
          })}
        </fieldset>
        <div className="quiz-actions">
          <span>{result ? `已尝试 ${result.attempts} 次` : '1 道理解题 · 可重复作答'}</span>
          {checked
            ? <button type="button" className="button button-secondary" onClick={retry}><RotateCcw size={15} />重新作答</button>
            : <button type="submit" className="button button-primary" disabled={selected === null}>检查答案</button>}
        </div>
      </form>
      {checked && (
        <div className={`quiz-feedback ${isCorrect ? 'correct' : 'wrong'}`} role="status">
          {isCorrect ? <CheckCircle2 size={20} /> : <CircleHelp size={20} />}
          <div><h3>{isCorrect ? '回答正确，理解得很棒' : '再想想这个动作要点'}</h3><p>{lesson.quiz.explanation}</p></div>
        </div>
      )}
    </section>
  )
}
