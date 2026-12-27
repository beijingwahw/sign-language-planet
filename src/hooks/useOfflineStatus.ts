import { useEffect, useState, useSyncExternalStore } from 'react'
import { hasOfflineCache, registerOfflineWorker } from '../lib/offline'

export type OfflineStatus = 'installing' | 'ready' | 'unavailable' | 'unsupported'

function subscribe(callback: () => void): () => void {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine
}

function getServerSnapshot(): boolean {
  return true
}

export function useOfflineStatus() {
  const online = useSyncExternalStore(subscribe, getOnlineSnapshot, getServerSnapshot)
  const [status, setStatus] = useState<OfflineStatus>(() =>
    import.meta.env.PROD && 'serviceWorker' in navigator ? 'installing' : 'unsupported')

  useEffect(() => {
    let active = true
    let generation = 0
    const refresh = () => {
      const current = ++generation
      const isCurrent = () => active && generation === current
      void registerOfflineWorker().then(async (registered) => {
        if (!registered) {
          if (isCurrent()) setStatus('unavailable')
          return
        }
        if (!isCurrent()) return
        const hasCache = await hasOfflineCache()
        if (isCurrent()) setStatus(hasCache ? 'ready' : 'unavailable')
      }).catch(() => {
        if (isCurrent()) setStatus('unavailable')
      })
    }
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      refresh()
      navigator.serviceWorker.addEventListener('controllerchange', refresh)
    }
    return () => {
      active = false
      if ('serviceWorker' in navigator) navigator.serviceWorker.removeEventListener('controllerchange', refresh)
    }
  }, [])

  return { online, status }
}
