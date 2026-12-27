import { Info } from 'lucide-react'
import type { Lesson } from '../data/lessons'
import { getLessonTrust } from '../lib/lessonTrust'

export default function LessonTrust({ lesson }: { lesson: Lesson }) {
  const trust = getLessonTrust(lesson)
  return (
    <section className="lesson-trust" aria-label="本课来源与适用范围">
      <h3><Info size={16} aria-hidden="true" />本课来源与适用范围</h3>
      <dl>
        <div><dt>语言与地区</dt><dd>{trust.language}</dd></div>
        <div><dt>资料</dt><dd>{trust.reference ? <><a href={trust.reference.url} target="_blank" rel="noreferrer">{trust.reference.label}（新窗口）</a><small>{trust.reference.status}</small></> : '当前课程未列出参考资料'}</dd></div>
        <div><dt>审核</dt><dd>{trust.reviewStatus}</dd></div>
      </dl>
      <p>中文是本应用的教学界面，不代表所有动作都属于中国手语。AI 只评估本课设定的手形或动作特征，不能判断当地手语表达是否正确。实际交流请向当地聋人社群或专业手语教师学习。</p>
    </section>
  )
}
