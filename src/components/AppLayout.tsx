import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  ChevronRight,
  Hand,
  Heart,
  Home,
  LockKeyhole,
  Menu,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useLearning } from '../context/learning-context'
import { getLesson } from '../data/lessons'
import { useOnboarding } from '../hooks/useOnboarding'
import { resolvePageTitle } from '../lib/pageTitle'
import { MOBILE_NAVIGATION_QUERY, navigationAccess } from '../lib/navigationAccess'
import AccessibilitySettings from './AccessibilitySettings'
import GuideDialog from './GuideDialog'
import Modal from './Modal'
import OfflineCard from './OfflineCard'

const NAVIGATION = [
  { to: '/', label: '学习首页', icon: Home, end: true },
  { to: '/lessons', label: '手语课堂', icon: BookOpen, end: false },
  { to: '/review', label: '复习计划', icon: CalendarCheck, end: false },
  { to: '/practice', label: 'AI 练习室', icon: Hand, end: false },
  { to: '/progress', label: '学习记录', icon: BarChart3, end: false },
]

const PAGE_NAMES: Record<string, string> = {
  '/': '学习首页',
  '/lessons': '手语课堂',
  '/review': '复习计划',
  '/practice': 'AI 练习室',
  '/progress': '学习记录',
}

function subscribeNavigationBreakpoint(callback: () => void) {
  const query = window.matchMedia(MOBILE_NAVIGATION_QUERY)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}
function getNarrowNavigation() {
  return window.matchMedia(MOBILE_NAVIGATION_QUERY).matches
}
const desktopNavigationSnapshot = () => false

type DialogType = 'privacy' | 'about' | 'notifications' | 'profile' | 'accessibility' | null

export default function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { progress, stats, persistenceError, persistenceConflict, retryPersistence } = useLearning()
  const [mobileOpen, setMobileOpen] = useState(false)
  const narrowNavigation = useSyncExternalStore(subscribeNavigationBreakpoint, getNarrowNavigation, desktopNavigationSnapshot)
  const { drawerOpen, sidebarInert, backgroundInert } = navigationAccess(narrowNavigation, mobileOpen)
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null)
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null)
  const wasMobileOpen = useRef(false)
  const wasNarrow = useRef(narrowNavigation)
  const sidebarRef = useRef<HTMLElement>(null)
  const [dialog, setDialog] = useState<DialogType>(null)
  const { showGuide, completeOnboarding, reopenGuide } = useOnboarding()
  const nextLesson = getLesson(progress.lastLessonId) ?? getLesson('hello')
  const pageName = location.pathname.startsWith('/lesson/')
    ? '课程详情'
    : PAGE_NAMES[location.pathname] ?? '手语星球'

  useEffect(() => { document.title = resolvePageTitle(location.pathname, location.search) }, [location.pathname, location.search])

  useEffect(() => {
    const id = location.hash.slice(1)
    if (id) {
      const frame = window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({
          block: 'start',
          behavior: document.documentElement.dataset.motion === 'reduce' ? 'instant' : 'smooth',
        })
      })
      return () => window.cancelAnimationFrame(frame)
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname, location.hash])

  useEffect(() => {
    // Resizing out of the drawer breakpoint cancels its requested state;
    // shrinking again must not reopen an old drawer.
    if (!narrowNavigation && mobileOpen) setMobileOpen(false)
  }, [narrowNavigation, mobileOpen])

  useEffect(() => {
    if (!drawerOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setMobileOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [drawerOpen])

  useEffect(() => {
    if (!drawerOpen) return
    const keepFocusInNavigation = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || document.querySelector('dialog[open]')) return
      const sidebar = sidebarRef.current
      const focusable = Array.from(sidebar?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [])
        .filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0 && !element.closest('[inert]'))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', keepFocusInNavigation)
    return () => window.removeEventListener('keydown', keepFocusInNavigation)
  }, [drawerOpen])

  useEffect(() => {
    if (drawerOpen && !wasMobileOpen.current) mobileCloseButtonRef.current?.focus()
    else if (narrowNavigation && (wasMobileOpen.current || (!wasNarrow.current
      && (sidebarRef.current?.contains(document.activeElement) || document.activeElement === document.body)))) {
      mobileMenuButtonRef.current?.focus()
    } else if (!narrowNavigation && wasMobileOpen.current
      && (document.activeElement === mobileCloseButtonRef.current || document.activeElement === document.body)) {
      sidebarRef.current?.querySelector<HTMLElement>('a[href]')?.focus()
    }
    wasMobileOpen.current = drawerOpen
    wasNarrow.current = narrowNavigation
  }, [drawerOpen, narrowNavigation])

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const search = String(data.get('search') ?? '').trim()
    navigate(search ? `/lessons?search=${encodeURIComponent(search)}` : '/lessons')
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" tabIndex={drawerOpen ? -1 : undefined}>跳至主要内容</a>
      {drawerOpen && <button tabIndex={-1} className="sidebar-backdrop" aria-label="关闭导航" onClick={() => setMobileOpen(false)} />}
      <aside ref={sidebarRef} id="primary-navigation" inert={sidebarInert} className={`sidebar ${drawerOpen ? 'is-open' : ''}`}>
        <Link to="/" className="brand" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark"><Hand size={26} strokeWidth={1.7} /><Sparkles size={13} /></span>
          <span><strong>手语星球</strong><small>SIGN & SHINE</small></span>
        </Link>
        <button ref={mobileCloseButtonRef} className="sidebar-close icon-button" aria-label="关闭导航" onClick={() => setMobileOpen(false)}><X size={20} /></button>
        <nav className="sidebar-nav" aria-label="主导航">
          <p className="nav-caption">学习空间</p>
          {NAVIGATION.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span>{label}</span>
              {label === 'AI 练习室' && <span className="ai-tag">AI</span>}
            </NavLink>
          ))}
          <p className="nav-caption nav-caption-second">一起成长</p>
          <Link to="/progress?tab=favorites" className="nav-item" onClick={() => setMobileOpen(false)}>
            <Heart size={20} strokeWidth={1.8} /><span>我的收藏</span>
            {progress.favorites.length > 0 && <span className="nav-count">{progress.favorites.length}</span>}
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <OfflineCard />
          <button className="privacy-card" onClick={() => setDialog('privacy')}>
            <ShieldCheck size={23} />
            <span><strong>你的影像，只属于你</strong><small>本地分析 · 不上传 · 不保存</small></span>
            <ChevronRight size={16} />
          </button>
          <button className="about-link" onClick={() => setDialog('about')}>
            关于手语星球 <span>·</span> 学习说明
          </button>
        </div>
      </aside>

      <div className="workspace" inert={backgroundInert}>
        <header className="topbar">
          <div className="topbar-context">
            <button ref={mobileMenuButtonRef} className="mobile-menu icon-button" aria-label={drawerOpen ? '关闭导航' : '打开导航'} aria-expanded={drawerOpen} aria-controls="primary-navigation" onClick={() => setMobileOpen((open) => !open)}>{drawerOpen ? <X size={22} /> : <Menu size={22} />}</button>
            <span>{pageName}</span>
          </div>
          <div className="topbar-actions">
            <form className="global-search" onSubmit={submitSearch} role="search">
              <Search size={17} />
              <input name="search" aria-label="搜索课程" placeholder="搜索想学习的手势…" autoComplete="off" />
              <kbd>↵</kbd>
            </form>
            <button className="icon-button" aria-label="学习偏好与可访问性" title="学习偏好与可访问性" onClick={() => setDialog('accessibility')}><Settings2 size={20} /></button>
            <button className="icon-button notification-button" aria-label="学习提醒" onClick={() => setDialog('notifications')}>
              <Bell size={20} />
              {progress.completed.length === 0 && <span className="notification-dot" />}
            </button>
            <button className="profile-button" onClick={() => setDialog('profile')} aria-label="查看我的学习空间">
              <span className="avatar">学</span>
              <span className="profile-copy"><strong>学习者</strong><small>自由探索中</small></span>
              <ChevronRight size={15} />
            </button>
          </div>
        </header>
        <main className="app-main" id="main-content" tabIndex={-1}>
          {persistenceError && <div className="card persistence-warning" role="status"><p>{persistenceConflict ? '另一标签页已修改记录，当前未保存学习活动仍在本页。为避免覆盖数据，请先导出备份再刷新。' : '本机学习记录写入遇到问题。你仍可学习；离开前请重试或导出备份。未成功的笔记或恢复操作请在原处重试。'}</p>{persistenceConflict ? <Link className="button button-secondary" to="/progress">前往备份</Link> : <button type="button" className="button button-secondary" onClick={retryPersistence}>重试保存当前记录</button>}</div> }
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>从指尖开始，让沟通多一份可能。</span>
          <span>基础手形学习，不替代专业手语教学</span>
        </footer>
      </div>

      <nav className="mobile-bottom-nav" inert={backgroundInert} aria-label="移动端导航">
        {NAVIGATION.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'active' : ''}>
            <Icon size={21} /><span>{label.replace('学习', '').replace('手语', '')}</span>
          </NavLink>
        ))}
      </nav>

      {dialog === 'privacy' && (
        <Modal title="你的隐私，由你掌握" onClose={() => setDialog(null)}>
          <div className="modal-feature-icon"><LockKeyhole size={28} /></div>
          <div className="prose-block">
            <h3>摄像头画面不离开你的设备</h3>
            <p>只有你主动点击开始练习并允许浏览器权限后，摄像头才会开启。AI 模型在当前设备上分析画面，不录像、不拍照、不上传，也不保存任何影像。</p>
            <ul className="check-list">
              <li>停止练习或离开页面时，立即关闭摄像头</li>
              <li>课程进度、笔记、偏好和复习计划仅保存在当前浏览器</li>
              <li>可以在学习记录中随时清除全部本地数据</li>
              <li>导出的学习备份由你自行保管，不包含影像</li>
            </ul>
            <p className="muted-copy">清除浏览器网站数据也会删除学习记录。本应用没有账号，也不会同步到其他设备。</p>
          </div>
          <button className="button button-primary button-full" onClick={() => setDialog(null)}>我知道了</button>
        </Modal>
      )}
      {dialog === 'about' && (
        <Modal title="关于手语星球" onClose={() => setDialog(null)}>
          <div className="about-brand"><span className="brand-mark"><Hand size={28} /><Sparkles size={13} /></span><div><h3>让每一次表达，都有回应</h3><p>一个轻松、友好的手语入门学习空间</p></div></div>
          <div className="prose-block">
            <p>课程从基础手形和日常表达开始，AI 使用 MediaPipe Hand Landmarker 提取 21 个手部关键点，再按手指伸展和动作轨迹给出反馈。</p>
            <p>当前 AI 仅评估已列出的基础手形与挥手、拇指弯曲动作，<strong>不是连续手语翻译工具</strong>。示意图用于辅助理解，地域手语表达可能存在差异，深入学习请咨询专业手语教师或当地聋人社群。</p>
            <p className="muted-copy">模型与示例素材来自 Google MediaPipe 公开资源，运行文件随应用本地提供。</p>
            <a className="text-link" href="https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker" target="_blank" rel="noreferrer">了解手部关键点模型<ChevronRight size={15} /></a>
          </div>
          <button className="button button-secondary button-full onboarding-reopen" onClick={() => { setDialog(null); reopenGuide() }}>查看新手指引</button>
        </Modal>
      )}
      {dialog === 'notifications' && (
        <Modal title="学习提醒" onClose={() => setDialog(null)}>
          <div className="notification-item"><span><Sparkles size={20} /></span><div><h3>今天，从一个手势开始</h3><p>{progress.completed.length === 0 ? '第一课只需 3 分钟，试试用挥手说声“你好”。' : `已完成 ${progress.completed.length} 节课程，保持自己的节奏就很棒。`}</p></div></div>
          <div className="notification-item"><span><ShieldCheck size={20} /></span><div><h3>你的学习记录在本机</h3><p>不需要注册账号。本周已有 {stats.weekCount} 次学习活动。</p></div></div>
          <button className="button button-primary button-full" onClick={() => { setDialog(null); navigate(`/lesson/${nextLesson?.id ?? 'hello'}`) }}>继续学习<ChevronRight size={17} /></button>
        </Modal>
      )}
      {dialog === 'profile' && (
        <Modal title="我的学习空间" onClose={() => setDialog(null)}>
          <div className="profile-modal-heading"><span className="avatar avatar-large">学</span><div><h3>自由学习者</h3><p>无需注册，轻松开始</p></div></div>
          <div className="profile-stats"><div><strong>{progress.completed.length}</strong><span>完成课程</span></div><div><strong>{stats.cameraCount}</strong><span>摄像头练习</span></div><div><strong>{stats.streak}</strong><span>连续学习天</span></div></div>
          <button className="button button-primary button-full" onClick={() => { setDialog(null); navigate('/progress') }}>查看学习记录<ChevronRight size={17} /></button>
        </Modal>
      )}
      {dialog === 'accessibility' && <AccessibilitySettings onClose={() => setDialog(null)} />}
      {showGuide && <GuideDialog onDismiss={completeOnboarding} onComplete={() => { completeOnboarding(); navigate('/lesson/hello') }} />}
    </div>
  )
}
