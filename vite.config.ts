import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { describeOfflineAI, renderOfflineWorker } from './scripts/offlineBuild.ts'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/sign-language-planet/',
  plugins: [
    react(),
    {
      name: 'offline-worker-build',
      apply: 'build',
      enforce: 'post',
      generateBundle(_options, bundle) {
        const template = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8')
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: renderOfflineWorker(template, Object.keys(bundle), describeOfflineAI((path) => readFileSync(new URL('./public/' + path, import.meta.url)))),
        })
      },
    },
  ],
  build: { cssMinify: false },
})
