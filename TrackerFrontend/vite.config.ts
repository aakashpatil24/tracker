/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Content-Security-Policy for the production build only (the dev server needs
// inline scripts for React Fast Refresh). Everything is self-hosted and the app
// makes no network requests, so the policy can be strict. Note: a <meta> CSP
// can't set frame-ancestors — configure that as a response header on the host.
const buildCsp = (apiOrigin: string) => [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

const cspPlugin = (apiOrigin: string): Plugin => ({
  name: 'inject-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp(apiOrigin) },
      injectTo: 'head-prepend',
    },
  ],
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const apiUrl = loadEnv(mode, '.', 'VITE_').VITE_API_URL ?? ''
  // Only the origin (scheme + host[:port]) goes into the CSP
  const apiOrigin = /^https?:\/\/[^/\s;]+/.exec(apiUrl)?.[0] ?? ''
  return {
    plugins: [react(), tailwindcss(), cspPlugin(apiOrigin)],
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
