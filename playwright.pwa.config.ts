import { defineConfig, devices } from '@playwright/test';
import { createHash } from 'node:crypto';

// PWA checks need the production build (the service worker is not active in dev). Run `pnpm run test:e2e:pwa`.
const port = Number(process.env.E2E_PWA_PORT) || 6000 + (parseInt(createHash('md5').update(process.cwd()).digest('hex').slice(0, 6), 16) % 600);

export default defineConfig({
  testDir: './e2e-pwa',
  reporter: [['list']],
  use: { baseURL: `http://localhost:${port}`, locale: 'es-ES', ...devices['Desktop Chrome'] },
  webServer: { command: `pnpm exec vite preview --port ${port} --strictPort`, url: `http://localhost:${port}`, reuseExistingServer: false, timeout: 60_000 },
});
