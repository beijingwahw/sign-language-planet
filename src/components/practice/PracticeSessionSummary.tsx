import { ArrowRight, Award, CheckCircle2, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function PracticeSessionSummary({ scores, onRestart }: {
  scores: number[]
  onRestart: () => void
}) {
  if (scores.length === 0) return null
  const average = Math.round(scores.reduce((total, score) => total + score, 0) / scores.length)
  const best = Math.max(...scores)

  return (
    <section className="session-summary" aria-label="本组练习总结">
      <div className="session-summary-heading"><span><CheckCircle2 size={25} /></span><div><p className="eyebrow">本组目标已达成</p><h2>这一组，完成得很棒</h2><p>每一次清晰的表达，都来自认真练习。</p></div></div>
      <div className="session-summary-stats"><div><strong>{scores.length}<small>次</small></strong><span>完成练习</span></div><div><strong>{average}<small>分</small></strong><span>平均匹配</span></div><div><strong>{best}<small>分</small></strong><span>最佳匹配</span></div></div>
      <div className="session-summary-actions"><button className="button button-primary" onClick={onRestart}><RotateCcw size={16} />再练一组</button><Link to="/lessons" className="button button-secondary">返回课堂<ArrowRight size={16} /></Link></div>
      <Award className="session-summary-award" size={75} />
    </section>
  )
}
