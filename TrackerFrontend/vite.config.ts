/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Security headers (incl. the Content-Security-Policy) are set by the host: see vercel.json.
// Its connect-src must allow the VITE_API_URL origin.

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && !loadEnv(mode, '.', 'VITE_').VITE_API_URL)
    throw new Error('VITE_API_URL must be set for builds (see .env.production)')
  return {
    plugins: [react(), tailwindcss()],
    build: {
      target: 'es2022',
      sourcemap: false,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
