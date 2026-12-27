import { createHash } from 'node:crypto'

// Include every emitted app asset, including lazy route chunks, in the worker.
// The build ID changes when the hashed asset set changes, isolating old and new
// caches during service worker installation.
export function renderOfflineWorker(template: string, bundleFiles: string[]) {
  const assets = [...new Set(bundleFiles.filter((file) => file.startsWith('assets/')))].sort()
  const buildId = createHash('sha256').update(template).update(JSON.stringify(assets)).digest('hex').slice(0, 16)
  if (!template.includes('/* BUILD_ASSETS */ []') || !template.includes("/* BUILD_ID */ 'development'")) {
    throw new Error('Offline worker build markers are missing')
  }
  return template
    .replace('/* BUILD_ASSETS */ []', JSON.stringify(assets))
    .replace("/* BUILD_ID */ 'development'", JSON.stringify(buildId))
}
