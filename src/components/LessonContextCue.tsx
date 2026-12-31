import { Info } from 'lucide-react'
import type { Lesson } from '../data/lessons'
import { getLessonTrust } from '../lib/lessonTrust'

// Reuse the existing curriculum's meaning and provenance, without introducing
// new signs, validating language claims, or turning context into a score.
export default function LessonContextCue({ lesson }: { lesson: Lesson }) {
  const trust = getLessonTrust(lesson)
  return (
    <aside className="lesson-context-cue" aria-label="本课情境与适用范围">
      <div><Info size={18} aria-hidden="true" /><p><strong>{trust.language}</strong><span>{trust.reviewStatus}；基础手形匹配不等于真实交流能力。</span></p></div>
      <details key={lesson.id}>
        <summary>理解本课示意情境与动作提示</summary>
        <p>{lesson.scenario}</p>
        <p>{lesson.tip}</p>
        <small>这是本课已有讲解，实际交流应结合当地聋人社群及语言教师指导。</small>
      </details>
    </aside>
  )
}
