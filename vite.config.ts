import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const description =
  'El simulador de hipotecas más completo: cuota, TAE, impuestos de tu comunidad, ¿te la darían? y lo que te queda al vender. Funciona sin conexión y tus datos no salen del dispositivo.'

/**
 * Content Security Policy for the built app (GitHub Pages can't send headers, so it goes in a <meta>).
 * Build only: the dev server injects inline scripts for HMR. Everything is served from our own origin;
 * 'wasm-unsafe-eval' lets pdf.js use its WebAssembly decoders, and blob:/data: cover its worker and fonts.
 * Inline styles are needed by React `style` props. frame-ancestors can't be set from a <meta>.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

const cspPlugin = (): Plugin => ({
  name: 'hipotekkie-csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cspPlugin(),
    // Installable app that works offline: the calculator needs no network at all.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png', 'logo-mono.svg'],
      manifest: {
        id: './',
        name: 'Hipotekkie · Calculadora de hipotecas',
        short_name: 'Hipotekkie',
        description,
        lang: 'es-ES',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        orientation: 'any',
        background_color: '#f6f6f3',
        theme_color: '#0f6b63',
        categories: ['finance', 'utilities', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-mono-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
        screenshots: [
          { src: 'screenshots/wide.webp', sizes: '1440x900', type: 'image/webp', form_factor: 'wide', label: 'Cuota, gastos y veredicto del banco en escritorio' },
          { src: 'screenshots/narrow.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'La calculadora en el móvil' },
        ],
        shortcuts: [
          { name: 'Nueva simulación', short_name: 'Simular', url: './', icons: [{ src: 'icon-mono-96.png', sizes: '96x96' }] },
          { name: 'Ver los resultados', short_name: 'Resultados', url: './#resultados', icons: [{ src: 'icon-mono-96.png', sizes: '96x96' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webp,woff2}'],
        // Install-time images only: not needed offline.
        globIgnores: ['screenshots/**', 'og-image.png', '404.html'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // React rarely changes: its own chunk stays cached across app updates.
        manualChunks: id => (/node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react' : undefined),
      },
    },
  },
  test: {
    // Pure-logic tests run in node; component tests opt in with `// @vitest-environment jsdom`
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/**/*.d.ts'],
      thresholds: {
        lines: 50,
        'src/utils/**': { lines: 90, branches: 80 },
        'src/store/**': { lines: 90, branches: 80 },
      },
    },
  },
})
