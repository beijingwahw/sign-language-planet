import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('tracked source contains no transcript omission markers', () => {
  // Scan Git-tracked text bytes, not a rendered/truncated display. Git ignores
  // binary model/image assets. The pattern itself contains no literal marker.
  const pattern = '…[[:space:]]*[0-9]+[[:space:]]+tokens?[[:space:]]+truncated[[:space:]]*…|[.][.][.][[:space:]]*[0-9]+[[:space:]]+tokens?[[:space:]]+truncated|[[][[:space:]]*[0-9]+[[:space:]]+tokens?[[:space:]]+truncated'
  const result = spawnSync('git', ['grep', '-I', '-l', '-E', pattern, '--', '.'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  })
  assert.equal(result.status, 1, result.status === 0
    ? 'Omission marker found in tracked files:\n' + result.stdout
    : 'Unable to inspect tracked source: ' + (result.stderr || result.error?.message))
})

test('stylesheet keeps the lesson layout and mobile navigation rules', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
  assert.match(css, /\.lesson-detail-grid\s*\{[^}]*display:\s*grid/)
  assert.match(css, /\.lesson-demo\s*\{[^}]*padding:/)
  assert.match(css, /@media\s*\(max-width:\s*960px\)\s*\{\s*\.sidebar\s*\{[^}]*transform:\s*translateX\(-100%\)/)
  assert.match(css, /\.workspace\s*\{\s*margin-left:\s*0;\s*\}/)
  assert.match(css, /\.mobile-menu\s*\{[^}]*display:\s*inline-flex/)
  assert.match(css, /\.mobile-bottom-nav\s*\{[^}]*position:\s*fixed;[^}]*display:\s*flex/)
})
