import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@iron-parley/engine': fileURLToPath(new URL('./packages/engine/src', import.meta.url)),
      '@iron-parley/content': fileURLToPath(new URL('./packages/content/src', import.meta.url)),
      '@iron-parley/protocol': fileURLToPath(new URL('./packages/protocol/src', import.meta.url)),
    },
  },
})