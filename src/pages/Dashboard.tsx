import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Check,
  ChevronRight,
  Circle,
  Hand,
  Heart,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import HandIllustration from '../components/HandIllustration'
import LearningPath from '../components/LearningPath'
import LessonCard from '../components/LessonCard'
import { ProgressRing, SectionHeader } from '../components/Ui'
import { useLearning } from '../context/learning-context'
import { getLesson, LESSONS } from '../data/lessons'
import { localDay } from '../lib/storage'
import { useToday } from '../hooks/useToday'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

export default function Dashboard() {
  const { progress, stats } = useLearning()
  const today = useToday()
  const nextLesson = LESSONS.find((lesson) => !progress.completed.includes(lesson.id))
    ?? getLesson(progress.lastLessonId)
    ?? LESSONS[0]
  const goalCompleted = Number(stats.todayLesson) + Number(stats.todayPractice)
  const todayIndex = (today.getDay() + 6) % 7
  const weekDays = WEEKDAYS.map((day, index) => {
    const date = new Date(today)
    date.setDate(date.getDate() - todayIndex + index)
    return { day, date: localDay(date) }
  })

  return (
    <div className="dashboard-page">
      <header className="dashboard-welcome">
        <div>
          <p className="eyebrow">每一次练习，都算数</p>
          <h1>你好，学习者<span className="title-dot">。</span></h1>
          <p>今天，也让我们从指尖开始，慢慢靠近彼此。</p>
        </div>
        <Link to="/lessons" className="button button-secondary desktop-only">探索课程<ArrowUpRight size={17} /></Link>
      </header>

      <div className="dashboard-top">
        <section className="welcome-hero">
          <div className="hero-copy">
            <span className="hero-badge"><Sparkles size={14} />让学习更有温度</span>
            <h2>用一双手，<br />连接更大的世界<span>。</span></h2>
            <p>从简单的手形开始，跟着示范慢慢练。<br className="desktop-only" />AI 反馈，让每一次进步都看得见。</p>
            <div className="hero-actions">
              <Link to={`/lesson/${nextLesson.id}`} className="button button-light">
                {progress.completed.length > 0 ? '继续学习' : '开始第一课'}<ArrowRight size={17} />
              </Link>
              <Link to={`/practice?lesson=${nextLesson.id}`} className="hero-text-link"><Hand size={18} />试试 AI 练习</Link>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <span className="hero-orbit hero-orbit-one" />
            <span className="hero-orbit hero-orbit-two" />
            <div className="hero-hand"><HandIllustration shape="open" playing motion="wave" /></div>
            <span className="hero-bubble hero-bubble-hello">你好<span>!</span></span>
            <span className="hero-bubble hero-bubble-love"><Heart size={16} />很高兴遇见你</span>
            <span className="hero-sparkle hero-sparkle-one">✦</span>
            <span className="hero-sparkle hero-sparkle-two">✦</span>
          </div>
        </section>

        <section className="daily-goal-card card">
          <div className="card-title-row"><span className="icon-tile icon-tile-peach"><Target size={20} /></span><span className="small-label">每天进步一点点</span></div>
          <div className="goal-card-heading"><h2>今日小目标</h2><ProgressRing value={goalCompleted * 50} label={`${goalCompleted}/2`} /></div>
          <div className="daily-task-list">
            <Link to={`/lesson/${nextLesson.id}`} className={stats.todayLesson ? 'is-done' : ''}>
              {stats.todayLesson ? <Check size={16} /> : <Circle size={16} />}
              <span>完成一节课程</span><ChevronRight size={15} />
            </Link>
            <Link to={`/practice?lesson=${nextLesson.id}`} className={stats.todayPractice ? 'is-done' : ''}>
              {stats.todayPractice ? <Check size={16} /> : <Circle size={16} />}
              <span>完成一次摄像头或照片分析</span><ChevronRight size={15} />
            </Link>
          </div>
          <p className="goal-encouragement">不必着急，自己的节奏刚刚好。</p>
        </section>
      </div>

      <div className="dashboard-columns">
        <div className="dashboard-main-column">
          <LearningPath />

          <section className="recommended-section">
            <SectionHeader title="为你推荐" description="简单易学，让表达多一点自信" link="/lessons" />
            <div className="lesson-grid dashboard-lesson-grid">
              {[LESSONS[0], LESSONS[1], LESSONS[6]].map((lesson) => <LessonCard key={lesson.id} lesson={lesson} />)}
            </div>
          </section>
        </div>

        <aside className="dashboard-aside">
          <section className="practice-promo">
            <span className="promo-icon"><Hand size={27} /></span>
            <span className="eyebrow">AI 练习室</span>
            <h2>动作对不对，<br />让 AI 帮你看。</h2>
            <p>实时关键点分析，<br />给你清晰的手形建议。</p>
            <Link to={`/practice?lesson=${nextLesson.id}`} className="button button-light button-full">开始练习<ArrowUpRight size={18} /></Link>
            <span className="promo-privacy"><ShieldCheck size={14} />影像只在本地处理</span>
          </section>
          <Link to="/review" className="review-dashboard-card"><span className="review-dashboard-icon"><CalendarCheck size={22} /></span><div><p className="eyebrow">复习计划</p><h3>{stats.dueReviews > 0 ? `今天有 ${stats.dueReviews} 项待复习` : '让知识，慢慢留下来'}</h3><p>{Object.keys(progress.reviews).length > 0 ? `已安排 ${Object.keys(progress.reviews).length} 课 · 累计复习 ${stats.reviewCount} 次` : '完成课程后，自动生成复习计划'}</p></div><ChevronRight size={17} /></Link>
          <section className="week-card card">
            <div className="section-header"><div><p className="eyebrow">本周足迹</p><h3>坚持，比完美更重要</h3></div><span className="week-total">{stats.weekCount}<small>次</small></span></div>
            <div className="week-days">
              {weekDays.map(({ day, date }, index) => (
                <div key={day} className={`${index === todayIndex ? 'today' : ''} ${progress.activityDates.includes(date) ? 'has-activity' : ''}`}>
                  <span>{day}</span><i>{progress.activityDates.includes(date) ? <Check size={13} /> : index === todayIndex ? date.slice(-2) : ''}</i>
                </div>
              ))}
            </div>
            <div className="week-progress"><span style={{ width: `${Math.min(100, stats.weekCount / progress.weeklyGoal * 100)}%` }} /></div>
            <p className="week-goal-copy">本周目标 {stats.weekCount}/{progress.weeklyGoal} 次学习<Link to="/progress">调整</Link></p>
          </section>
        </aside>
      </div>
    </div>
  )
}
