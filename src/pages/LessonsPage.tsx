import { BookOpen, CheckCircle2, Filter, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import LessonCard from '../components/LessonCard'
import { EmptyState, PageHeading } from '../components/Ui'
import { CATEGORIES, LESSONS } from '../data/lessons'
import { useLearning } from '../context/learning-context'

export default function LessonsPage() {
  const { progress } = useLearning()
  const [params, setParams] = useSearchParams()
  const categoryParam = params.get('category')
  const category = CATEGORIES.includes(categoryParam as typeof CATEGORIES[number])
    ? categoryParam as typeof CATEGORIES[number]
    : '全部课程'
  const search = params.get('search') ?? ''
  const filter = params.get('filter') ?? 'all'

  function updateParam(key: string, value: string, defaultValue = '') {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (!value || value === defaultValue) next.delete(key)
      else next.set(key, value)
      return next
    }, { replace: true })
  }

  const filteredLessons = LESSONS.filter((lesson) => {
    if (category !== '全部课程' && lesson.category !== category) return false
    const normalizedSearch = search.trim().toLowerCase()
    if (normalizedSearch) {
      const haystack = [lesson.title, lesson.subtitle, lesson.category, lesson.shapeLabel, ...lesson.keywords].join(' ').toLowerCase()
      if (!haystack.includes(normalizedSearch)) return false
    }
    if (filter === 'completed' && !progress.completed.includes(lesson.id)) return false
    if (filter === 'uncompleted' && progress.completed.includes(lesson.id)) return false
    if (filter === 'favorites' && !progress.favorites.includes(lesson.id)) return false
    if (filter === 'quiz' && progress.quizResults[lesson.id]?.passed) return false
    return true
  })

  return (
    <div className="lessons-page">
      <PageHeading
        eyebrow="手语课堂 · 从基础开始"
        title="每一节课，都是新的连接"
        description="跟着清晰的步骤，学习一个手形，也学会一种表达。"
        action={<div className="course-count"><BookOpen size={21} /><span><strong>{LESSONS.length}</strong> 节入门课程</span></div>}
      />
      <div className="course-overview">
        <div><span className="icon-tile icon-tile-mint"><BookOpen size={21} /></span><p><strong>3 个学习主题</strong><small>问候、手形与日常表达</small></p></div>
        <div><span className="icon-tile icon-tile-peach"><Sparkles size={21} /></span><p><strong>AI 针对性反馈</strong><small>看见细节，练得更准确</small></p></div>
        <div><span className="icon-tile icon-tile-lavender"><CheckCircle2 size={21} /></span><p><strong>{progress.completed.length} 节已完成</strong><small>每一点进步都值得记录</small></p></div>
      </div>
      <div className="course-toolbar">
        <div className="category-tabs" role="group" aria-label="课程分类">
          {CATEGORIES.map((item) => (
            <button key={item} className={category === item ? 'active' : ''} aria-pressed={category === item} onClick={() => updateParam('category', item, '全部课程')}>
              {item}<span>{item === '全部课程' ? LESSONS.length : LESSONS.filter((lesson) => lesson.category === item).length}</span>
            </button>
          ))}
        </div>
        <div className="course-filter-row">
          <label className="inline-search"><Search size={18} /><input value={search} onChange={(event) => updateParam('search', event.target.value)} placeholder="搜索课程或手形" aria-label="在课程中搜索" /></label>
          <label className="filter-select"><SlidersHorizontal size={17} /><span className="sr-only">筛选学习状态</span><select value={filter} onChange={(event) => updateParam('filter', event.target.value, 'all')}><option value="all">全部状态</option><option value="uncompleted">尚未学完</option><option value="completed">已经学完</option><option value="favorites">我的收藏</option><option value="quiz">待完成自测</option></select></label>
        </div>
      </div>
      <div className="results-heading"><h2>{category}</h2><span><Filter size={14} />找到 {filteredLessons.length} 节课程</span></div>
      {filteredLessons.length > 0 ? (
        <div className="lesson-grid course-lesson-grid">{filteredLessons.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} />)}</div>
      ) : (
        <EmptyState title="没有找到相关课程" description="试试其他关键词或清除筛选，发现更多可以学习的手形。" action={<button className="button button-primary" onClick={() => setParams({})}>查看全部课程</button>} />
      )}
      <aside className="learning-note"><span className="note-icon">i</span><div><h3>手语，不只是手的动作</h3><p>表情、目光和身体姿态同样重要。不同地区的手语表达可能有所不同，本课程用于入门启蒙，不替代专业手语教学。</p></div></aside>
    </div>
  )
}
