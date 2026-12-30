import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  // The older copy of this check still expects the pre-#141 practice button.
  // The corrected check lives in tests/browser/p6Preview.spec.mjs.
  grepInvert: /unapproved Percentage increase and decrease preview shows a clear preparing state/,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  use: {
    // Exercise the production Node server so same-origin /api routes are real.
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: 'npm run start',
      url: 'http://127.0.0.1:3000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        FIREBASE_USE_ADC: 'false',
        GEMINI_USE_MOCK: 'true',
        VITE_E2E_ALLOW_ANONYMOUS_EVALUATION: 'true',
      },
    },
    {
      // Keep the explicit Vite preview smoke target available as well.
      command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      // Synthetic Cloudflare pilot server for accessibility and signed-in e2e checks.
      command: 'bunx tsx scripts/serve-cloudflare-pilot-test.ts',
      url: 'http://127.0.0.1:4180/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: { PORT: '4180' },
    },
  ],
});
