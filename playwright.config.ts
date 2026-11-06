import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:38999', ...devices['Desktop Chrome'], channel: 'chrome' },
  webServer: { command: 'npm run dev -- -p 38999', url: 'http://127.0.0.1:38999', reuseExistingServer: !process.env.CI, timeout: 120_000 },
})
