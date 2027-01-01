import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpenCheck, CalendarCheck, Check, CheckCircle2, Clock3, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import ReviewSession from '../components/ReviewSession'
import { PageHeading } from '../components/Ui'
import { useLearning } from '../context/learning-context'
import { getLesson, LESSONS } from '../data/lessons'
import { getLessonTrust } from '../lib/lessonTrust'
import { formatDueDate, isReviewDue, isReviewedToday, REVIEW_LEVELS } from '../lib/review'
import type { ReviewEntry, ReviewResult } from '../lib/review'
import type { Lesson } from '../data/lessons'

interface ReviewCardProps {
  lesson: Lesson
  entry: ReviewEntry
  early: boolean
  reviewedToday: boolean
  today: Date
  onStart: () => void
}

function ReviewLessonCard({ lesson, entry, early, reviewedToday, today, onStart }: ReviewCardProps) {
  return (
    <article className={`review-lesson-card theme-${lesson.theme}`}>
      <div className="review-card-art review-card-recall-art" aria-hidden="true"><BookOpenCheck size={32} /></div>
      <div className="review-card-content">
        <div className="review-card-heading"><div><p>{lesson.category}</p><h3>{lesson.title}</h3></div><span className={`review-due-badge ${early ? '' : 'is-due'}`}><Clock3 size={13} />{formatDueDate(entry.dueDate, today)}</span></div>
        <p className="review-language-scope">{getLessonTrust(lesson).language}</p>
        <div className="review-card-meta"><span>阶段 {entry.level + 1} · {REVIEW_LEVELS[entry.level]}</span><span>已复习 {entry.reviewCount} 次</span></div>
        {entry.lastResult && <p className="review-last-result">上次自评：{entry.lastResult === 'again' ? '还需巩固' : '已经掌握'}</p>}
        <div className="review-card-actions">
          {reviewedToday ? <span className="review-today-done"><Check size={16} />今天已复习</span> : <button className={early ? 'button button-secondary' : 'button button-primary'} onClick={onStart}>{early ? '提前复习' : '开始复习'}<ArrowRight size={15} /></button>}
        </div>
        <Link to={`/lesson/${lesson.id}`} className="review-demo-link">查看动作示范<ArrowRight size={14} /></Link>
      </div>
    </article>
  )
}

export default function ReviewPage() {
  const { progress, stats, today, markReview } = useLearning()
  const [session, setSession] = useState<{ lesson: Lesson; entry: ReviewEntry; early: boolean } | null>(null)
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const confirmationRef = useRef<HTMLDivElement>(null)
  const focusReceipt = useRef(false)
  useEffect(() => {
    if (!confirmation || !focusReceipt.current) return
    // The previous action button may disappear when the review is recorded.
    // Give the native dialog time to complete its own focus restoration.
    const frame = window.requestAnimationFrame(() => {
      confirmationRef.current?.focus()
      focusReceipt.current = false
    })
    return () => window.cancelAnimationFrame(frame)
  }, [confirmation])

  const scheduled = LESSONS.flatMap((lesson) => {
    const entry = progress.reviews[lesson.id]
    return entry ? [{ lesson, entry }] : []
  }).sort((a, b) => Date.parse(a.entry.dueDate) - Date.parse(b.entry.dueDate))
  const dueItems = scheduled.filter(({ entry }) => isReviewDue(entry, today))
  const upcomingItems = scheduled.filter(({ entry }) => !isReviewDue(entry, today))
  const nextLesson = getLesson(progress.lastLessonId) ?? LESSONS[0]

  function startReview(lesson: Lesson, entry: ReviewEntry, early: boolean) {
    if (submitting) return
    focusReceipt.current = false
    setConfirmation(null)
    setSession({ lesson, entry, early })
  }

  async function handleReviewOutcome(outcome: ReviewResult) {
    if (!session || submitting) return
    focusReceipt.current = true
    setSubmitting(true)
    const result = await markReview(session.lesson.id, outcome, session.early)
    setSubmitting(false)
    setSession(null)
    if (!result) {
      setConfirmation('这次复习未重复记录；请查看当前的复习计划。')
      return
    }
    setConfirmation(`“${session.lesson.title}”的复习自评${result.persisted ? '已记录' : '暂留在当前会话，本机尚未保存'}，下次复习：${formatDueDate(result.entry.dueDate, result.reviewedAt)}。`)
  }

  return (
    <div className="review-page">
      <PageHeading
        headingRef={headingRef}
        eyebrow="复习计划 · 让知识留下来"
        title="温故，才能知新"
        description="根据真实学习记录安排复习，不急不躁，按自己的节奏记住每一个手形。"
        action={<span className="local-data-badge"><CalendarCheck size={16} />{scheduled.length} 个复习计划</span>}
      />
      <div className="review-stats-grid">
        <div className="review-stat-card"><span>今日待复习</span><strong>{dueItems.length}<small>项</small></strong><p>{dueItems.length ? '花一点时间，巩固一下' : '没有到期任务，轻松学习'}</p></div>
        <div className="review-stat-card"><span>已安排计划</span><strong>{scheduled.length}<small>课</small></strong><p>来自真实课程与自测记录</p></div>
        <div className="review-stat-card"><span>累计复习</span><strong>{stats.reviewCount}<small>次</small></strong><p>每次自评，都调整下一次日期</p></div>
      </div>
      {confirmation && <div ref={confirmationRef} tabIndex={-1} className="review-confirmation" role="status"><CheckCircle2 size={20} /><p>{confirmation}</p><button className="text-button" onClick={() => { headingRef.current?.focus(); setConfirmation(null) }}>知道了</button></div>}

      {scheduled.length === 0 ? (
        <section className="review-empty-state">
          <span className="review-empty-icon"><CalendarCheck size={35} /></span>
          <p className="eyebrow">你的复习计划，从真实学习开始</p>
          <h2>先学会一个手形，再慢慢记住它</h2>
          <p>完成一节课或通过理解自测后，会自动生成次日复习计划。之后按照 1、3、7、14、30 天的间隔逐步巩固。</p>
          <div><Link to={`/lesson/${nextLesson.id}`} className="button button-primary">开始学习<ArrowRight size={17} /></Link><Link to="/lessons" className="button button-secondary">浏览全部课程</Link></div>
        </section>
      ) : (
        <>
          <section className="review-section">
            <div className="section-header"><div><h2>今天待复习</h2><p>根据你的计划，今天可以巩固这些内容</p></div><span className="review-section-count">{dueItems.length} 项</span></div>
            {dueItems.length === 0 ? (
              <div className="review-clear-card"><CheckCircle2 size={25} /><div><h3>今天没有到期的复习</h3><p>可以学习新课，也可以按自己的节奏提前复习。</p></div><a href="#review-upcoming" className="text-link">看看接下来的计划<ArrowRight size={15} /></a></div>
            ) : (
              <div className="review-card-grid">{dueItems.map(({ lesson, entry }) => <ReviewLessonCard key={lesson.id} lesson={lesson} entry={entry} early={false} reviewedToday={isReviewedToday(entry.lastReviewedAt, today)} today={today} onStart={() => startReview(lesson, entry, false)} />)}</div>
            )}
          </section>
          <section className="review-section" id="review-upcoming">
            <div className="section-header"><div><h2>接下来的计划</h2><p>想提前一点？也可以按自己的节奏复习</p></div><span className="review-section-count">{upcomingItems.length} 项</span></div>
            {upcomingItems.length > 0 ? <div className="review-card-grid">{upcomingItems.map(({ lesson, entry }) => <ReviewLessonCard key={lesson.id} lesson={lesson} entry={entry} early reviewedToday={isReviewedToday(entry.lastReviewedAt, today)} today={today} onStart={() => startReview(lesson, entry, true)} />)}</div> : <div className="review-clear-card"><CheckCircle2 size={23} /><div><h3>全部计划都已完成</h3><p>新的学习成果会继续生成复习计划。</p></div><Link to={`/lesson/${nextLesson.id}`} className="text-link">继续学习<ArrowRight size={15} /></Link></div>}
          </section>
        </>
      )}
      <aside className="review-method-note"><Info size={19} /><div><h3>复习间隔如何工作？</h3><p>复习时先回忆试做，再对照示范进行自评。每次选择“已经掌握”，下次复习会进入 3、7、14、30 天的后续间隔；“还需巩固”会重新回到次日复习。你的自评只用于调整自己的计划，不是 AI 对记忆能力的判断。</p></div></aside>
      {session && <ReviewSession key={session.lesson.id} lesson={session.lesson} entry={session.entry} early={session.early} submitting={submitting} onClose={() => { focusReceipt.current = false; setSession(null) }} onOutcome={handleReviewOutcome} />}
    </div>
  )
}
