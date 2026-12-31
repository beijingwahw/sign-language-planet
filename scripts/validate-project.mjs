import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const fail = (message) => {
  console.error(`✗ ${message}`)
  process.exitCode = 1
}
const pass = (message) => console.log(`✓ ${message}`)

const requiredFiles = [
  'index.html',
  'public/manifest.webmanifest',
  'public/sw.js',
  'public/ai/hand_landmarker.task',
  'public/ai/wasm/vision_wasm_internal.js',
  'public/ai/wasm/vision_wasm_internal.wasm',
  'public/ai/wasm/vision_wasm_nosimd_internal.js',
  'public/ai/wasm/vision_wasm_nosimd_internal.wasm',
  'public/ai/wasm/vision_wasm_module_internal.js',
  'public/ai/wasm/vision_wasm_module_internal.wasm',
  'src/data/lessons.ts',
  'src/components/AppErrorBoundary.tsx',
]
for (const file of requiredFiles) {
  if (existsSync(resolve(root, file))) pass(`required asset: ${file}`)
  else fail(`missing required asset: ${file}`)
}

const lessons = readFileSync(resolve(root, 'src/data/lessons.ts'), 'utf8')
const ids = [...lessons.matchAll(/^\s+id:\s+'([^']+)'/gm)].map((match) => match[1])
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index)
const lessonBlocks = lessons.split(/(?=^\s+id:\s*')/m).filter((block) => /^(?:\s+)?id:\s*'/m.test(block))
for (const [index, block] of lessonBlocks.entries()) {
  const id = block.match(/^\s+id:\s*'([^']+)'/m)?.[1] ?? `lesson-${index + 1}`
  const requiredFields = ['title', 'subtitle', 'description', 'scenario', 'tip']
  const missing = requiredFields.filter((field) => !new RegExp(`^\\s+${field}:\\s*'[^']+'`, 'm').test(block))
  const stepCount = (block.match(/^\s+{ title:/gm) ?? []).length
  if (missing.length || stepCount < 3) fail(`lesson ${id} is incomplete${missing.length ? ` (missing ${missing.join(', ')})` : ''}${stepCount < 3 ? ` (needs 3 steps, found ${stepCount})` : ''}`)
}
if (lessonBlocks.length === ids.length) pass(`${lessonBlocks.length} lessons include core learning copy and 3+ steps`)
if (ids.length === 0) fail('no lessons found')
else if (duplicates.length) fail(`duplicate lesson ids: ${[...new Set(duplicates)].join(', ')}`)
else pass(`${ids.length} lessons have unique ids`)

const references = [...lessons.matchAll(/url:\s*'(https?:\/\/[^']+)'/g)].map((match) => match[1])
if (references.length === 0) pass('no external lesson references')
else if (references.every((url) => url.startsWith('https://'))) pass(`${references.length} lesson references use HTTPS`)
else fail('all external lesson references must use HTTPS')

const sw = readFileSync(resolve(root, 'public/sw.js'), 'utf8')
const offline = readFileSync(resolve(root, 'src/lib/offline.ts'), 'utf8')
if (sw.includes("'shell-cache-status'") && offline.includes("'shell-cache-status'") && sw.includes('const CACHE_NAME = `sign-language-planet-v')) pass('offline readiness is queried from the controlling worker')
else fail('offline shell readiness protocol or versioned cache is missing')

const html = readFileSync(resolve(root, 'index.html'), 'utf8')
if (html.includes('rel="manifest"') && html.includes('apple-touch-icon') && html.includes('meta name="description"')) pass('index includes PWA metadata')
else fail('index is missing required PWA metadata')
