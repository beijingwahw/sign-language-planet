import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Award,
  BarChart3,
  Bookmark,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ChevronRight,
  Flame,
  Hand,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import HandIllustration from '../components/HandIllustration'
import Modal from '../components/Modal'
import ProgressBackup from '../components/ProgressBackup'
import { EmptyState, PageHeading, ProgressRing } from '../components/Ui'
import { useLearning } from '../context/learning-context'
import { getLesson, LESSONS } from '../data/lessons'
import { captureNoteDraftSnapshot, hasNoteDrafts } from '../lib/noteDrafts'
import type { NoteDraftSnapshot } from '../lib/noteDrafts'
import { hasLearnerData } from '../lib/backup'
import { buildPracticeCsv } from '../lib/practiceCsv'
import { localDay, MAX_PRACTICE_RECORDS } from '../lib/storage'
import { WEEKLY_GOAL_OPTIONS } from '../lib/weeklyGoal'
const PRACTICE_SOURCE_FILTERS = [
  { value: 'all', label: '全部方式' },
  { value: 'camera', label: '摄像头练习' },
  { value: 'sample', label: '官方示例分析' },
  { value: 'photo', label: '本地照片分析' },
] as const

type PracticeSourceFilter = typeof PRACTICE_SOURCE_FILTERS[number]['value']

export default function ProgressPage() {
  const { progress, stats, setWeeklyGoal, resetProgress } = useLearning()
  const [params, setParams] = useSearchParams()
  const [showReset, setShowReset] = useState(false)
  const [resetError, setResetError] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetSnapshot, setResetSnapshot] = useState<string | null>(null)
  const [resetDraftSnapshot, setResetDraftSnapshot] = useState<NoteDraftSnapshot | null>(null)
  const [resetNotice, setResetNotice] = useState<string | null>(null)
  const [exportNotice, setExportNotice] = useState<string | null>(null)
  const [hasDrafts, setHasDrafts] = useState(hasNoteDrafts)
  useEffect(() => {
    const refresh=()=>setHasDrafts(hasNoteDrafts())
    window.addEventListener('storage',refresh)
    window.addEventListener('focus',refresh)
    return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}
  }, [])
  function openReset() {
    setResetError(false)
    setResetNotice(null)
    setResetSnapshot(JSON.stringify(progress))
    setResetDraftSnapshot(captureNoteDraftSnapshot())
    setShowReset(true)
  }
  async function confirmReset() {
    if (resetSnapshot===null || resetDraftSnapshot===null || resetting) {
      setResetError(true)
      return
    }
    setResetting(true)
    const result=await resetProgress(resetSnapshot,resetDraftSnapshot)
    setResetting(false)
    if (!result.progressCleared) { setResetError(true); return }
    const cleanup=result.draftCleanup
    const remaining=cleanup?.remaining ?? null
    setHasDrafts(remaining===null || remaining>0)
    setResetNotice(cleanup?.complete ? '学习记录、学习目标与草稿已清除。'
      : remaining===null ? '学习记录及目标已清除，但无法确认是否仍有草稿，请重试或核对。'
      : `学习记录及目标已清除，但仍有 ${remaining} 条草稿未能清除，可重新确认后再处理。`)
    setShowReset(false)
  }
  const showFavorites = params.get('tab') === 'favorites'
  const completedLessons = LESSONS.filter((lesson) => progress.completed.includes(lesson.id))
  const favoriteLessons = LESSONS.filter((lesson) => progress.favorites.includes(lesson.id))
  const { todayIndex, days, futureCount } = stats.calendar
  const maxActivity = Math.max(1, ...days.map((day) => day.count))
  const requestedSource = params.get('practiceSource')
  const practiceSource: PracticeSourceFilter = PRACTICE_SOURCE_FILTERS.some((filter) => filter.value === requestedSource)
    ? requestedSource as PracticeSourceFilter
    : 'all'
  const requestedLesson = params.get('practiceLesson')
  const practiceLesson = requestedLesson && LESSONS.some((lesson) => lesson.id === requestedLesson)
    ? requestedLesson
    : 'all'
  const showAllPractices = params.get('allPractices') === '1'
  const filteredPractices = progress.practices.filter((record) =>
    (practiceSource === 'all' || record.source === practiceSource)
    && (practiceLesson === 'all' || record.lessonId === practiceLesson))
  const visiblePractices = showAllPractices ? filteredPractices : filteredPractices.slice(0, 8)
  const hasPracticeFilters = practiceSource !== 'all' || practiceLesson !== 'all'

  function updatePracticeQuery(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setExportNotice(null)
    setParams(next, { replace: true })
  }

  function exportPracticeCsv() {
    if (filteredPractices.length === 0) return
    const blob = new Blob([buildPracticeCsv(filteredPractices)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    const lessonSuffix = practiceLesson === 'all' ? '' : `-${getLesson(practiceLesson)?.title ?? practiceLesson}`
    const sourceSuffix = practiceSource === 'all' ? '' : `-${PRACTICE_SOURCE_FILTERS.find((filter) => filter.value === practiceSource)?.label ?? ''}`
    anchor.download = `手语星球-练习记录-${localDay()}${lessonSuffix}${sourceSuffix}.csv`
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setExportNotice(`已按当前筛选导出 ${filteredPractices.length} 条练习记录，不包含影像`)
  }

  return (
    <div className="progress-page">
      <PageHeading eyebrow="学习记录 · 看见自己的成长" title="每一步，都值得被看见" description="不必和别人比较，按照自己的节奏，一点点进步。" action={<div className="progress-heading-actions"><Link to="/review" className="button button-primary"><CalendarCheck size={16} />复习计划{stats.dueReviews > 0 && <span className="review-link-count">{stats.dueReviews}</span>}</Link><span className="local-data-badge"><LockKeyhole size={16} />仅保存在本机</span></div>} />
      <div className="stats-grid">
        <div className="stat-card"><span className="icon-tile icon-tile-mint"><CheckCircle2 size={23} /></span><div><strong>{progress.completed.length}<small> / {LESSONS.length}</small></strong><p>已完成课程</p></div><span className="stat-decoration">学习</span></div>
        <div className="stat-card"><span className="icon-tile icon-tile-peach"><Hand size={23} /></span><div><strong>{stats.cameraCount}<small> 次</small></strong><p>保留的摄像头练习</p></div><span className="stat-decoration">练习</span></div>
        <div className="stat-card"><span className="icon-tile icon-tile-lavender"><Award size={23} /></span><div><strong>{stats.bestScore || '—'}<small>{stats.bestScore ? ' 分' : ''}</small></strong><p>最佳摄像头匹配</p></div><span className="stat-decoration">突破</span></div>
        <div className="stat-card"><span className="icon-tile icon-tile-sunny"><Flame size={23} /></span><div><strong>{stats.streak}<small> 天</small></strong><p>连续学习</p></div><span className="stat-decoration">坚持</span></div>
      </div>

      <div className="progress-overview-grid">
        <section className="card weekly-activity-card">
          <div className="section-header"><div><p className="eyebrow">本周 · 周一至周日</p><h2>学习的小小足迹</h2></div><span className="icon-tile"><BarChart3 size={20} /></span></div>
          {progress.activityDates.length === 0 ? (
            <div className="chart-empty"><CalendarDays size={30} /><p>完成一节课或一次 AI 练习后，<br />这里会留下你的学习足迹。</p><Link to="/lessons" className="text-link">开始学习<ArrowRight size={16} /></Link></div>
          ) : (
            <div className="activity-chart" aria-label="本周学习活动次数柱状图">
              {days.map((day, index) => (
                <div className="activity-bar-column" key={day.key}><span className="bar-value">{day.count || ''}</span><div className="activity-bar-track"><div className={`activity-bar ${index === todayIndex ? 'today' : ''}`} style={{ height: `${day.count ? Math.max(18, day.count / maxActivity * 100) : 0}%` }} /></div><span className={index === todayIndex ? 'today-label' : ''}>{index === todayIndex ? '今天' : `周${day.label}`}</span></div>
              ))}
            </div>
          )}
          <div className="chart-caption"><span><i className="legend-dot" />学习活动次数</span><span>本周共 {stats.weekCount} 次</span></div>
          {futureCount > 0 && <p className="muted-copy">有 {futureCount} 次活动日期晚于今天，原日期仍保留，暂不计入当前足迹或目标。</p>}
        </section>
        <section className="card weekly-goal-panel">
          <span className="icon-tile icon-tile-peach"><CalendarDays size={21} /></span>
          <p className="eyebrow">为自己定个小目标</p><h2>本周学习计划</h2>
          <div className="weekly-goal-progress"><ProgressRing value={stats.weekCount / progress.weeklyGoal * 100} /><div><strong>{stats.weekCount}<small> / {progress.weeklyGoal} 次</small></strong><p>{stats.weekCount >= progress.weeklyGoal ? '目标达成，为自己鼓掌吧' : '每一次练习，都离目标更近一点'}</p></div></div>
          <label className="goal-select-label">每周学习目标<select value={progress.weeklyGoal} onChange={(event) => setWeeklyGoal(Number(event.target.value))}>{WEEKLY_GOAL_OPTIONS.map(({value,label})=><option key={value} value={value}>{label}</option>)}</select></label>
          <p className="muted-copy">目标包含课程完成、首次自测通过、复习和成功的 AI 练习。学习足迹保留最近 500 次活动，同一天的多次活动分别计数。</p>
        </section>
      </div>

      <div className="records-grid">
        <section className="card practice-history-card">
          <div className="section-header"><div><h2>练习记录</h2><p>本机最多保留 {MAX_PRACTICE_RECORDS} 条练习记录（各来源合计）；统计、筛选与导出基于当前保留记录。</p></div><div className="practice-history-actions"><button className="text-button" title={filteredPractices.length === 0 ? '当前筛选没有可导出的记录' : '按当前筛选导出保留记录'} disabled={filteredPractices.length === 0} onClick={exportPracticeCsv}><Download size={15} />导出 CSV</button><Link to="/practice" className="text-link">再练一次<ChevronRight size={16} /></Link></div></div>
          {progress.practices.length === 0 ? (
            <EmptyState title="还没有练习记录" description="去 AI 练习室完成一次手形练习，真实结果会记录在这里。" action={<Link to="/practice" className="button button-primary">开始练习<ArrowRight size={16} /></Link>} />
          ) : (
            <>
              <div className="practice-history-filters" role="group" aria-label="练习记录筛选">
                <label className="history-filter"><span>课程</span><select aria-label="按课程筛选练习记录" value={practiceLesson} onChange={(event) => updatePracticeQuery({ practiceLesson: event.target.value, allPractices: null })}><option value="all">全部课程</option>{LESSONS.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}</select><ChevronDown size={14} /></label>
                <label className="history-filter"><span>方式</span><select aria-label="按方式筛选练习记录" value={practiceSource} onChange={(event) => updatePracticeQuery({ practiceSource: event.target.value, allPractices: null })}>{PRACTICE_SOURCE_FILTERS.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}</select><ChevronDown size={14} /></label>
              </div>
              <p className="history-filter-result" role="status">{hasPracticeFilters ? '筛选出' : '共'} {filteredPractices.length} 条记录{!showAllPractices && filteredPractices.length > 8 ? '，显示最近 8 条' : ''}</p>
              {exportNotice && <p className="backup-notice success" role="status">{exportNotice}</p>}
              {visiblePractices.length === 0 ? (
                <EmptyState title="没有符合条件的记录" description="当前筛选下还没有练习记录。清除筛选不会影响已保存的学习数据。" action={<button className="button button-secondary" onClick={() => updatePracticeQuery({ practiceLesson: null, practiceSource: null, allPractices: null })}>清除筛选</button>} />
              ) : (
                <>
                  <div className="practice-record-list" id="practice-record-list">{visiblePractices.map((record) => {
                    const lesson = getLesson(record.lessonId)
                    if (!lesson) return null
                    return <Link to={`/practice?lesson=${lesson.id}`} className="practice-record" key={record.id}><span className={`record-hand theme-${lesson.theme}`}><HandIllustration shape={lesson.shape} /></span><span className="record-copy"><strong>{lesson.title}</strong><small>{new Date(record.completedAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {record.source === 'camera' ? '摄像头练习' : record.source === 'photo' ? '本地照片分析' : '官方示例分析'}</small></span><span className="record-score">{record.score}<small>分</small></span><ChevronRight size={17} /></Link>
                  })}</div>
                  {filteredPractices.length > 8 && <button className="text-button history-expand-button" aria-expanded={showAllPractices} aria-controls="practice-record-list" onClick={() => updatePracticeQuery({ allPractices: showAllPractices ? null : '1' })}>{showAllPractices ? '收起记录' : `查看全部 ${filteredPractices.length} 条`}<ChevronDown className={showAllPractices ? 'is-expanded' : ''} size={15} /></button>}
                </>
              )}
            </>
          )}
        </section>
        <aside className="progress-side">
          <section className="card completed-card">
            <div className="section-header"><div><h2>已学会的手形</h2><p>{completedLessons.length ? '记得常常复习哦' : '你的新技能，正在路上'}</p></div><span className="small-count">{completedLessons.length}</span></div>
            {completedLessons.length ? <div className="completed-lesson-chips">{completedLessons.map((lesson) => <Link to={`/lesson/${lesson.id}`} key={lesson.id}><Check size={14} />{lesson.title}</Link>)}</div> : <div className="completed-placeholder"><Hand size={27} /><p>从“你好”开始，<br />学会你的第一个手势。</p><Link to="/lesson/hello" className="text-link">学习第一课<ChevronRight size={15} /></Link></div>}
            <div className="quiz-progress-line"><CheckCircle2 size={16} /><span>理解自测</span><strong>{Object.values(progress.quizResults).filter((result) => result.passed).length} / {LESSONS.length}</strong></div>
            <Link to="/review" className="quiz-progress-line review-progress-line"><CalendarCheck size={16} /><span>复习计划</span><strong>{stats.reviewCount} 次<ChevronRight size={14} /></strong></Link>
          </section>
          <section className="card data-control-card"><ShieldCheck size={24} /><h3>你的记录，你做主</h3><p>学习数据只保存在当前浏览器，不上传到服务器。</p><ProgressBackup />{resetNotice && <p className="backup-notice" role="status">{resetNotice}</p>}<button className="text-button danger-text" onClick={openReset} disabled={!hasLearnerData(progress) && !hasDrafts}><Trash2 size={15} />清除全部学习记录</button></section>
        </aside>
      </div>

      <section className="card favorites-section" id="favorites">
        <div className="section-header"><div><h2><Bookmark size={21} />我的收藏</h2><p>把想学、想复习的课程放在一起</p></div>{showFavorites && <button className="text-button" onClick={() => updatePracticeQuery({ tab: null })}>收起提示<Check size={15} /></button>}</div>
        {favoriteLessons.length ? <div className="favorite-lesson-list">{favoriteLessons.map((lesson) => <Link to={`/lesson/${lesson.id}`} key={lesson.id} className={`favorite-lesson theme-${lesson.theme}`}><HandIllustration shape={lesson.shape} /><span><strong>{lesson.title}</strong><small>{lesson.category} · {lesson.duration} 分钟</small></span><ChevronRight size={18} /></Link>)}</div> : <div className="favorites-empty"><Bookmark size={24} /><p>点击课程上的收藏图标，把感兴趣的内容留在这里。</p><Link to="/lessons" className="text-link">去发现课程<ArrowRight size={16} /></Link></div>}
      </section>

      {showReset && <Modal title="清除学习记录？" onClose={() => setShowReset(false)}><div className="modal-feature-icon warning-icon"><RotateCcw size={26} /></div><p className="modal-description">将删除本浏览器中的课程进度、收藏、练习记录、复习计划、学习笔记、未保存草稿与学习目标。这个操作无法撤销，但不会影响任何摄像头权限。</p>{resetError && <p className="backup-notice error" role="alert">清除未写入本机，或确认期间记录/草稿已更新；现有记录和草稿已保留。可取消后重新确认。</p>}<div className="modal-actions"><button className="button button-secondary" onClick={() => setShowReset(false)}>保留记录</button><button className="button button-danger" disabled={resetting} onClick={confirmReset}><Trash2 size={17} />确认清除</button></div></Modal>}
    </div>
  )
}
