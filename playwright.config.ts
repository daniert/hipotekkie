import { defineConfig, devices } from '@playwright/test';
import { createHash } from 'node:crypto';

// Each worktree gets its own stable port so parallel sessions never share a server.
const port = Number(process.env.E2E_PORT) || 5300 + (parseInt(createHash('md5').update(process.cwd()).digest('hex').slice(0, 6), 16) % 600);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL, locale: 'es-ES', trace: 'retain-on-failure' },
  projects: [
    // mobile.spec.ts covers the bottom bar and touch layout, which only exist on small screens.
    { name: 'desktop', testIgnore: 'mobile.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `pnpm exec vite --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
