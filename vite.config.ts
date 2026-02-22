import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  plugins: [svelte()],
  build: { outDir: 'dist' },
  server: {
    proxy: {
      // VITE_WORKER_URL is set in docker-compose.yml; falls back to localhost for bare npm dev
      '/api': process.env.VITE_WORKER_URL ?? 'http://localhost:8787',
    },
  },
})
