import { createHash } from 'node:crypto'

export const AI_ASSET_PATHS = [
  'ai/hand_landmarker.task',
  'ai/wasm/vision_wasm_internal.js',
  'ai/wasm/vision_wasm_internal.wasm',
  'ai/wasm/vision_wasm_nosimd_internal.js',
  'ai/wasm/vision_wasm_nosimd_internal.wasm',
  'ai/wasm/vision_wasm_module_internal.js',
  'ai/wasm/vision_wasm_module_internal.wasm',
] as const

export function describeOfflineAI(read: (path: string) => Uint8Array) {
  return AI_ASSET_PATHS.map((path) => {
    const data = read(path)
    return { path, bytes: data.byteLength, sha256: createHash('sha256').update(data).digest('hex') }
  })
}

// Include every emitted app asset, including lazy route chunks, in the worker.
// Shell builds and the optional AI package have independent content identities.
export function renderOfflineWorker(template: string, bundleFiles: string[], aiAssets: ReturnType<typeof describeOfflineAI>) {
  const assets = [...new Set(bundleFiles.filter((file) => file.startsWith('assets/')))].sort()
  const aiManifest = JSON.stringify(aiAssets)
  const aiId = createHash('sha256').update(aiManifest).digest('hex').slice(0, 16)
  const buildId = createHash('sha256').update(template).update(JSON.stringify(assets)).update(aiId).digest('hex').slice(0, 16)
  const markers = ['/* BUILD_ASSETS */ []', "/* BUILD_ID */ 'development'", '/* AI_ASSETS */ []', "/* AI_ID */ 'development'"]
  if (markers.some((marker) => !template.includes(marker))) {
    throw new Error('Offline worker build markers are missing')
  }
  return template
    .replace(markers[0], JSON.stringify(assets))
    .replace(markers[1], JSON.stringify(buildId))
    .replace(markers[2], aiManifest)
    .replace(markers[3], JSON.stringify(aiId))
}
