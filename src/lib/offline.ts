export const OFFLINE_CACHE_NAME = 'sign-language-planet-v1'

export async function registerOfflineWorker(): Promise<boolean> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return false
  try {
    await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      const controlled = await new Promise<boolean>((resolve) => {
        const cleanup = () => {
          window.clearTimeout(timeout)
          navigator.serviceWorker.removeEventListener('controllerchange', onChange)
        }
        const onChange = () => {
          cleanup()
          resolve(true)
        }
        const timeout = window.setTimeout(() => {
          cleanup()
          resolve(false)
        }, 10000)
        navigator.serviceWorker.addEventListener('controllerchange', onChange, { once: true })
        if (navigator.serviceWorker.controller) {
          cleanup()
          resolve(true)
        }
      })
      if (!controlled) return false
    }
    return true
  } catch {
    return false
  }
}
