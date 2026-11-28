import { useEffect, useState, useSyncExternalStore } from 'react'
import { OFFLINE_CACHE_NAME, registerOfflineWorker } from '../lib/offline'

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
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      void registerOfflineWorker().then(async (registered) => {
        if (!registered) {
          if (active) setStatus('unavailable')
          return
        }
        if (!active) return
        await import('../pages/PracticePage')
        const hasCache = await caches.has(OFFLINE_CACHE_NAME)
        if (active) setStatus(hasCache ? 'ready' : 'unavailable')
      }).catch(() => {
        if (active) setStatus('unavailable')
      })
    }
    return () => {
      active = false
    }
  }, [])

  return { online, status }
}
