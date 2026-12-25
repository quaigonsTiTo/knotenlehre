import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  // Software-3D auf Rechnern ohne Grafikkarte ist langsam
  timeout: 60_000,
  workers: process.env.CI ? 1 : 2,
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173/knotenlehre/',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    launchOptions: { executablePath: process.env.CHROMIUM || undefined },
  },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173/knotenlehre/', reuseExistingServer: !process.env.CI },
});
