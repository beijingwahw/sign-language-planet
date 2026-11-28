import { useEffect, useState } from 'react'

export function getNextDayDelay(now: Date): number {
  if (!Number.isFinite(now.getTime())) return 60_000
  const next = new Date(now)
  next.setHours(24, 0, 0, 50)
  return Math.max(1, next.getTime() - now.getTime())
}

export function useToday(): Date {
  const [today, setToday] = useState(() => new Date())

  useEffect(() => {
    let timer: number | undefined
    const update = () => {
      const now = new Date()
      setToday((current) => current.toDateString() === now.toDateString() ? current : now)
      timer = window.setTimeout(update, getNextDayDelay(now))
    }
    const refresh = () => {
      window.clearTimeout(timer)
      update()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisibility)
    update()
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return today
}

