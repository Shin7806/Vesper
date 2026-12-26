import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5190, strictPort: true, watch: { ignored: ['**/archive/**', '**/model/build/**', '**/VESPER-*'] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1400, rollupOptions: { input: ['index.html'] } }
})
