import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: {
    // Vite preview serves only the SPA and turns /api/* into index.html.
    // Run the production Node entrypoint so browser tests exercise real APIs.
    command: 'npm run start',
    url: 'http://127.0.0.1:3000/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: {
      NODE_ENV: 'test',
      PORT: '3000',
      HOST: '127.0.0.1',
      APP_URL: 'http://127.0.0.1:3000',
      DISABLE_HMR: 'true',
      FIREBASE_USE_ADC: 'false',
      GEMINI_USE_MOCK: 'true',
    },
  },
});
