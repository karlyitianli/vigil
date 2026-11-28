import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from GitHub Pages as a project site at karls.design/vigil/
export default defineConfig({
  base: '/vigil/',
  plugins: [react()],
})
