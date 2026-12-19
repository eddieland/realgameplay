import { defineConfig } from 'vite'

export default defineConfig({
  // Each game is its own chunk (registry.ts imports it lazily), so the launcher stays small.
  build: { target: 'es2023', sourcemap: true },
})
