import { ArrowUpRight, Bookmark, Check, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Lesson } from '../data/lessons'
import { useLearning } from '../context/learning-context'
import HandIllustration from './HandIllustration'

export default function LessonCard({ lesson }: { lesson: Lesson }) {
  const { progress, toggleFavorite, setLastLesson } = useLearning()
  const isFavorite = progress.favorites.includes(lesson.id)
  const isComplete = progress.completed.includes(lesson.id)
  const quizPassed = progress.quizResults[lesson.id]?.passed === true

  return (
    <article className={`lesson-card theme-${lesson.theme}`}>
      <button
        type="button"
        className={`bookmark-button ${isFavorite ? 'is-active' : ''}`}
        aria-label={isFavorite ? `取消收藏${lesson.title}` : `收藏${lesson.title}`}
        aria-pressed={isFavorite}
        onClick={() => toggleFavorite(lesson.id)}
      >
        <Bookmark size={18} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
      <Link to={`/lesson/${lesson.id}`} className="lesson-card-link" onClick={() => setLastLesson(lesson.id)}>
        <div className="lesson-card-art">
          <span className="lesson-category-tag">{lesson.category}</span>
          {isComplete && <span className="lesson-complete-tag"><Check size={13} />已学完</span>}
          <HandIllustration shape={lesson.shape} showMotion={lesson.motion !== undefined} motion={lesson.motion} />
        </div>
        <div className="lesson-card-body">
          <p className="lesson-card-kicker">{lesson.level} · {lesson.shapeLabel}</p>
          <h3>{lesson.title}</h3>
          <p className="lesson-card-subtitle">{lesson.subtitle}</p>
          <div className="lesson-card-footer">
            <span><Clock3 size={15} />{lesson.duration} 分钟</span>
            {quizPassed && <span className="quiz-pass-label"><Check size={13} />自测通过</span>}
            <span className="lesson-card-arrow"><ArrowUpRight size={19} /></span>
          </div>
        </div>
      </Link>
    </article>
  )
}
