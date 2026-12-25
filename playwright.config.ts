import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against a production build that syncs with the local stand-in server.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174', trace: 'retain-on-failure' },
  projects: [
    { name: 'android-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'linux-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'linux-firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: [
    { command: 'node scripts/mock-sync-server.mjs', port: 8787, reuseExistingServer: true },
    {
      command: 'VITE_SYNC_MODE=mock VITE_MOCK_URL=http://localhost:8787 npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4174 --strictPort --bypass-lock',
      port: 4174,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
