import { useState } from 'react'
import { ArrowRight, BookOpenCheck, Brain, CalendarCheck, Camera, ChevronLeft, Hand, Settings2, ShieldCheck } from 'lucide-react'
import Modal from './Modal'
import HandIllustration from './HandIllustration'
import { LESSONS } from '../data/lessons'

interface GuideDialogProps {
  onDismiss: () => void
  onComplete: () => void
}

const FLOW = [
  { icon: BookOpenCheck, title: '看示范', description: '跟着手形和步骤，慢慢学会一个动作' },
  { icon: Brain, title: '理解自测', description: '用一道小题，确认自己真的理解' },
  { icon: Hand, title: 'AI 练习', description: '让关键点反馈帮你看见动作细节' },
  { icon: CalendarCheck, title: '复习巩固', description: '按自己的计划，把表达留在记忆里' },
]

export default function GuideDialog({ onDismiss, onComplete }: GuideDialogProps) {
  const [page, setPage] = useState(0)
  const titles = ['从指尖开始', '四步记住一个手势', '你的学习空间']

  return (
    <Modal title={`新手指引 · ${titles[page]}`} onClose={onDismiss} className="guide-modal">
      <div className="guide-progress" aria-label={`新手引导第 ${page + 1} 步，共 3 步`}>{[0, 1, 2].map((step) => <span key={step} className={step <= page ? 'active' : ''} />)}</div>
      {page === 0 && (
        <div className="guide-welcome">
          <div className="guide-hand"><HandIllustration shape="open" showMotion /></div>
          <h3>从简单的手形开始，<br />学会一种表达。</h3>
          <p>这里有 {LESSONS.length} 节短课程，每次只需几分钟。先看示范，再做自测和练习，不用一次学完，也不用和别人比较。</p>
          <span>AI 目前辅助基础手形与动作练习，不是连续手语翻译。</span>
        </div>
      )}
      {page === 1 && (
        <div className="guide-flow-wrap">
          <p className="guide-flow-intro">每个小小的进步，都值得被看见。我们会根据真实学习状态，给你下一步建议。</p>
          <ol className="guide-flow">{FLOW.map(({ icon: Icon, title, description }, index) => <li key={title}><span className="guide-flow-number">0{index + 1}</span><Icon size={21} /><div><strong>{title}</strong><p>{description}</p></div></li>)}</ol>
        </div>
      )}
      {page === 2 && (
        <div className="guide-privacy">
          <div><ShieldCheck size={22} /><span><strong>记录在本机</strong><p>课程、笔记、偏好和复习计划只保存在当前浏览器，备份由你自己保管。</p></span></div>
          <div><Camera size={22} /><span><strong>摄像头由你决定</strong><p>主动允许后才会开启，画面不上传、不保存，停止或离开即断开。</p></span></div>
          <div><Settings2 size={22} /><span><strong>按你的方式学习</strong><p>顶栏可以调整界面大小、对比度和动画效果，也可以随时重看这份引导。</p></span></div>
        </div>
      )}
      <div className="guide-actions">
        <button className="text-button" onClick={onDismiss}>先自己看看</button>
        <div>{page > 0 && <button className="button button-secondary" onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} />上一步</button>}<button className="button button-primary" onClick={page === 2 ? onComplete : () => setPage((current) => current + 1)}>{page === 2 ? '开始学习' : '下一步'}<ArrowRight size={16} /></button></div>
      </div>
    </Modal>
  )
}
