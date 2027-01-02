import { defineConfig, devices } from '@playwright/test';

// Four-role browser tests for the MEDHORA screens.
//
// They run against the real MEDHORA Worker over a throwaway SQLite file
// (`scripts/medhora-e2e/server.ts`), so the screens, routes, permissions and SQL
// under test are the product's own. Only sign-in is synthetic. The MEDHORA
// screens must be built first: `npm --prefix medhora run build`.
export default defineConfig({
  testDir: './tests/medhora-e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:4300',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: 'npm run e2e:medhora:serve',
      url: 'http://127.0.0.1:4300/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
