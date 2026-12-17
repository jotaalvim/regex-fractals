import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // relative paths: the site is served from /regex-fractals/, not from the root
  base: './',
  plugins: [react()],
})
