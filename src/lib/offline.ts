const OFFLINE_CACHE_VERSION = 'sign-language-planet-v4'

export async function hasOfflineCache(): Promise<boolean> {
  const base = import.meta.env.BASE_URL
  const entry = new URL(`${base}index.html`, window.location.origin).href
  const names = await caches.keys()
  for (const name of names) {
    if (name.startsWith(`${OFFLINE_CACHE_VERSION}:`) && name.endsWith(`:${base}`)) {
      // addAll is atomic: a newly opened but incomplete cache is not ready.
      if (await caches.match(entry, { cacheName: name })) return true
    }
  }
  return false
}

export async function registerOfflineWorker(): Promise<boolean> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return false
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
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
