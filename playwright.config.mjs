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
  webServer: [],
});
