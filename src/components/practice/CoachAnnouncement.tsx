import { useEffect, useState } from 'react'
import type { CoachAnnouncement as Announcement } from '../../lib/coachAnnouncement'

// Brief camera-frame fluctuations must not make the whole feedback card
// chatter. Completion, image results and deliberate action states are immediate.
export default function CoachAnnouncement({ text, immediate }: Announcement) {
  const [announced, setAnnounced] = useState('')
  useEffect(() => {
    if (immediate) {
      setAnnounced(text)
      return
    }
    const timer = window.setTimeout(() => setAnnounced(text), 450)
    return () => window.clearTimeout(timer)
  }, [text, immediate])
  return <p className="sr-only coach-announcement" role="status" aria-live="polite" aria-atomic="true">{announced}</p>
}
