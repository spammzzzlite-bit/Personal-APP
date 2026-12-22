import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { localData } from './server/plugin.ts'

export default defineConfig({
  plugins: [react(), localData()],
  server: { host: 'localhost', port: 5173 },
  preview: { host: 'localhost', port: 4173 },
})
