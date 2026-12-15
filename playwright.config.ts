import { defineConfig, devices } from '@playwright/test';

// Local: serves ./dist (build first with the same MARGIN_BASE). Live: set E2E_BASE_URL.
const base = (process.env.MARGIN_BASE ?? '/').replace(/\/?$/, '/');
const port = Number(process.env.E2E_PORT ?? 4173);
const live = process.env.E2E_BASE_URL;
const baseURL = live ? live.replace(/\/?$/, '/') : `http://127.0.0.1:${port}${base}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'off', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: live
    ? undefined
    : {
        command: 'node scripts/serve.mjs',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        env: { MARGIN_BASE: base, PORT: String(port) },
      },
});
