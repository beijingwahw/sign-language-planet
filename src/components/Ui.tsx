import type { ReactNode, Ref } from 'react'
import { ArrowRight, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'

export function PageHeading({ eyebrow, title, description, action, headingRef }: {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
  headingRef?: Ref<HTMLHeadingElement>
}) {
  return (
    <header className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {action && <div className="page-heading-action">{action}</div>}
    </header>
  )
}

export function SectionHeader({ title, description, link, linkLabel = '查看全部' }: {
  title: string
  description?: string
  link?: string
  linkLabel?: string
}) {
  return (
    <div className="section-header">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {link && <Link to={link} className="text-link">{linkLabel}<ArrowRight size={16} /></Link>}
    </div>
  )
}

export function ProgressRing({ value, label }: { value: number; label?: string }) {
  const safeValue = Math.max(0, Math.min(100, value))
  const radius = 29
  const circumference = 2 * Math.PI * radius
  return (
    <div className="progress-ring" role="img" aria-label={`已完成 ${Math.round(safeValue)}%`}>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle className="ring-track" cx="36" cy="36" r={radius} />
        <circle
          className="ring-value"
          cx="36"
          cy="36"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - safeValue / 100)}
        />
      </svg>
      <strong>{label ?? `${Math.round(safeValue)}%`}</strong>
    </div>
  )
}

export function EmptyState({ title, description, action }: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon"><SearchX size={28} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
