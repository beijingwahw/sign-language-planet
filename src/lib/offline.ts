import { registerAndWaitForControl } from './offlineControl'

export async function hasOfflineCache(): Promise<boolean> {
  // Only the controlling worker's complete shell counts as ready. A cache
  // opened by another installation is not sufficient evidence.
  const status = await requestOfflineWorker('shell-cache-status', 5_000)
  return isStatusObject(status) && status.complete === true
}

export async function registerOfflineWorker(): Promise<boolean> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return false
  return registerAndWaitForControl(
    navigator.serviceWorker,
    () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }),
    { schedule: (callback, delay) => window.setTimeout(callback, delay), cancel: (timer) => window.clearTimeout(timer) },
  )
}

export interface OfflineAIStatus {
  totalBytes: number
  missingBytes: number
  legacyBytes: number
  complete: boolean
}

function isStatusObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function requestOfflineWorker(type: string, timeoutMs: number): Promise<unknown> {
  const controller = navigator.serviceWorker?.controller
  if (!controller) return Promise.reject(new Error('Offline worker is not controlling the page'))
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const cleanup = () => {
      window.clearTimeout(timeout)
      channel.port1.close()
    }
    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('Offline request timed out'))
    }, timeoutMs)
    channel.port1.onmessage = ({ data }) => {
      cleanup()
      if (data?.ok && data.status) resolve(data.status)
      else reject(new Error('Offline cache unavailable'))
    }
    try { controller.postMessage({ type }, [channel.port2]) } catch (error) {
      cleanup()
      reject(error)
    }
  })
}

// Ask the controlling worker, so a stale app cannot accidentally download into
// or report readiness from a different build's cache.
export async function requestOfflineAI(type: 'ai-cache-status' | 'prepare-ai-cache'): Promise<OfflineAIStatus> {
  const status = await requestOfflineWorker(type, type === 'prepare-ai-cache' ? 600_000 : 5_000)
  if (!isStatusObject(status) || typeof status.complete !== 'boolean'
    || typeof status.totalBytes !== 'number' || !Number.isFinite(status.totalBytes) || status.totalBytes <= 0
    || typeof status.missingBytes !== 'number' || !Number.isFinite(status.missingBytes) || status.missingBytes < 0
    || status.missingBytes > status.totalBytes || status.complete !== (status.missingBytes === 0)) {
    throw new Error('Offline AI status unavailable')
  }
  // Older controlling workers omit legacyBytes during upgrade.
  const legacyBytes = status.legacyBytes ?? 0
  if (typeof legacyBytes !== 'number' || !Number.isFinite(legacyBytes) || legacyBytes < 0
    || legacyBytes > status.totalBytes - status.missingBytes) throw new Error('Offline AI status unavailable')
  return { complete: status.complete, totalBytes: status.totalBytes, missingBytes: status.missingBytes, legacyBytes }
}
