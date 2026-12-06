import { defineConfig } from '@playwright/test';

// Browser tests run against the real full stack: Express serves dist/ and /api on one port,
// backed by a fresh seeded SQLite database (scripts/e2e-server.mjs).
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5180',
    channel: process.env.PW_CHANNEL || undefined,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && node scripts/e2e-server.mjs',
    url: 'http://127.0.0.1:5180/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 180000,
  },
});
