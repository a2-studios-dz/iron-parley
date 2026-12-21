import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: {
      '@iron-parley/engine': fileURLToPath(new URL('./packages/engine/src', import.meta.url)),
      '@iron-parley/content': fileURLToPath(new URL('./packages/content/src', import.meta.url)),
      '@iron-parley/protocol': fileURLToPath(new URL('./packages/protocol/src', import.meta.url)),
    },
  },
})