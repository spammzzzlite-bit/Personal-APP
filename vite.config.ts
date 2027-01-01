import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { phone } from './online/build.ts'
import { localData } from './server/plugin.ts'

/** The app as the laptop runs it. With `--mode phone` it is the version that goes online (online/). */
export default defineConfig(({ mode }) => (mode === 'phone'
  ? { plugins: [react(), phone()], build: { outDir: 'dist-phone', emptyOutDir: true } }
  : { plugins: [react(), localData()], server: { host: 'localhost', port: 5173 }, preview: { host: 'localhost', port: 4173 } }))
