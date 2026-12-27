import assert from 'node:assert/strict';
import http from 'node:http';
import type { App, AppOptions, Credential, ServiceAccount } from 'firebase-admin/app';
import type { Firestore } from 'firebase-admin/firestore';
import { createServerApp } from '../server/app';
import { loadServerEnv, type ServerEnvConfig } from '../server/lib/env';
import {
  FirebaseAdminNotConfiguredError,
  initializeFirebaseAdmin,
  verifyFirebaseIdToken,
  resetFirebaseAdminCacheForTests,
  type FirebaseAdminInitDeps,
} from '../server/lib/firebaseAdmin';
import { createAuthMiddleware } from '../server/middleware/auth';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function test(name: string, fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, error: message });
    console.error(`FAIL: ${name} -> ${message}`);
  }
}

function makeEnv(overrides: Partial<ServerEnvConfig> = {}): ServerEnvConfig {
  return {
    port: 3000,
    host: '127.0.0.1',
    nodeEnv: 'test',
    isProduction: false,
    appUrl: 'https://allowed.example.com',
    geminiApiKey: null,
    geminiModel: 'gemini-helium',
    geminiUseMock: true,
    firebaseProjectId: 'magnificent-era-14flp',
    firebaseDatabaseId: 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48',
    clientFirebaseProjectId: 'magnificent-era-14flp',
    clientFirebaseDatabaseId: 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48',
    firebaseServiceAccountJson: null,
    googleApplicationCredentials: null,
    firebaseUseAdc: false,
    bootstrapAdminEmail: 'gksomani@gmail.com',
    ...overrides,
  };
}

function validSaJson(projectId = 'magnificent-era-14flp'): string {
  return JSON.stringify({
    project_id: projectId,
    client_email: 'svc-test@magnificent-era-14flp.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\\nSYNTHETIC_TEST_ONLY\\n-----END PRIVATE KEY-----\\n',
  });
}

function createFakeDeps() {
  let capturedInitOptions: AppOptions | undefined;
  let capturedDatabaseId: string | undefined;
  let initCalled = 0;

  const fakeApp = {
    name: '[DEFAULT]',
    options: { projectId: 'magnificent-era-14flp' },
  } as unknown as App;
  const fakeDb = { __fakeDb: true } as unknown as Firestore;

  const deps: FirebaseAdminInitDeps = {
    getApps: () => [],
    initializeApp: (options) => {
      initCalled += 1;
      capturedInitOptions = options;
      return fakeApp;
    },
    getFirestore: (_app, databaseId) => {
      capturedDatabaseId = databaseId;
      return fakeDb;
    },
    cert: (_sa: ServiceAccount) => ({ getAccessToken: async () => ({ access_token: 'x', expires_in: 1 }) }) as Credential,
    applicationDefault: () => ({ getAccessToken: async () => ({ access_token: 'x', expires_in: 1 }) }) as Credential,
    fileExists: () => false,
    readFile: () => '',
  };

  return {
    deps,
    fakeApp,
    fakeDb,
    getInitCalled: () => initCalled,
    getCapturedInitOptions: () => capturedInitOptions,
    getCapturedDatabaseId: () => capturedDatabaseId,
  };
}

async function captureLogs(fn: () => void | Promise<void>): Promise<string> {
  const captured: string[] = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origError = console.error;
  console.log = (...args: unknown[]) => captured.push(args.map(String).join(' '));
  console.warn = (...args: unknown[]) => captured.push(args.map(String).join(' '));
  console.error = (...args: unknown[]) => captured.push(args.map(String).join(' '));
  try {
    await fn();
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    console.error = origError;
  }
  return captured.join('\n');
}

async function run(): Promise<void> {
  // 1. Matching service-account project ID + correct database ID
  await test('Matching service-account project_id initialises cleanly with exact database ID', () => {
    const mock = createFakeDeps();
    const env = makeEnv({ firebaseServiceAccountJson: validSaJson('magnificent-era-14flp') });
    const res = initializeFirebaseAdmin(env, mock.deps);

    assert.equal(res.status.configured, true);
    assert.equal(res.status.mode, 'service_account_json');
    assert.equal(res.status.projectId, 'magnificent-era-14flp');
    assert.equal(res.status.databaseId, 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48');
    assert.equal(mock.getInitCalled(), 1);
    assert.equal(mock.getCapturedInitOptions()?.projectId, 'magnificent-era-14flp');
    assert.equal(mock.getCapturedDatabaseId(), 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48');
  });

  // 2. Mismatched service-account project ID
  await test('Mismatched service-account project_id is rejected without connecting', () => {
    const mock = createFakeDeps();
    const env = makeEnv({ firebaseServiceAccountJson: validSaJson('other-unrelated-project') });
    const res = initializeFirebaseAdmin(env, mock.deps);

    assert.equal(res.status.configured, false);
    assert.equal(res.status.mode, 'init_error');
    assert.equal(res.status.errorCode, 'PROJECT_ID_MISMATCH');
    assert.equal(res.app, null);
    assert.equal(res.db, null);
    assert.equal(mock.getInitCalled(), 0);
  });

  // 3. Server env project ID mismatch against firebase-applet-config.json
  await test('Server firebaseProjectId mismatching firebase-applet-config.json is rejected', () => {
    const mock = createFakeDeps();
    const env = makeEnv({
      firebaseProjectId: 'different-server-project',
      firebaseServiceAccountJson: validSaJson('different-server-project'),
    });
    const res = initializeFirebaseAdmin(env, mock.deps);

    assert.equal(res.status.configured, false);
    assert.equal(res.status.mode, 'init_error');
    assert.equal(res.status.errorCode, 'PROJECT_ID_MISMATCH');
    assert.equal(mock.getInitCalled(), 0);
  });

  // 4. Database ID mismatch against firebase-applet-config.json
  await test('Server firebaseDatabaseId mismatching firebase-applet-config.json is rejected', () => {
    const mock = createFakeDeps();
    const env = makeEnv({
      firebaseDatabaseId: 'wrong-database-id',
      firebaseServiceAccountJson: validSaJson('magnificent-era-14flp'),
    });
    const res = initializeFirebaseAdmin(env, mock.deps);

    assert.equal(res.status.configured, false);
    assert.equal(res.status.mode, 'init_error');
    assert.equal(res.status.errorCode, 'DATABASE_ID_MISMATCH');
    assert.equal(mock.getInitCalled(), 0);
  });

  // 5. Missing project ID (both env and service account)
  await test('Missing project_id in env or service account fails closed', () => {
    const mockEnv = createFakeDeps();
    const resEnv = initializeFirebaseAdmin(
      makeEnv({
        firebaseProjectId: null,
        firebaseServiceAccountJson: validSaJson('magnificent-era-14flp'),
      }),
      mockEnv.deps,
    );
    assert.equal(resEnv.status.configured, false);
    assert.equal(resEnv.status.errorCode, 'MISSING_PROJECT_ID');
    assert.equal(mockEnv.getInitCalled(), 0);

    const mockSa = createFakeDeps();
    const saNoProject = JSON.stringify({
      client_email: 'svc-test@example.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nSYNTHETIC\\n-----END PRIVATE KEY-----\\n',
    });
    const resSa = initializeFirebaseAdmin(
      makeEnv({ firebaseServiceAccountJson: saNoProject }),
      mockSa.deps,
    );
    assert.equal(resSa.status.configured, false);
    assert.equal(resSa.status.errorCode, 'SERVICE_ACCOUNT_MISSING_FIELDS');
    assert.equal(mockSa.getInitCalled(), 0);
  });

  // 6. Malformed credential JSON & strict credential snippet redaction in logs
  await test('Malformed JSON fails closed and leaks zero credential snippets to logs or status', async () => {
    const sentinel = 'ULTRA_SECRET_SENTINEL_9f8e7d6c5b4a';
    const malformedJson = `{"project_id":"magnificent-era-14flp","private_key":"-----BEGIN PRIVATE KEY-----${sentinel}", INVALID_TOKEN_${sentinel}`;
    const mock = createFakeDeps();
    let res!: ReturnType<typeof initializeFirebaseAdmin>;

    const logs = await captureLogs(() => {
      res = initializeFirebaseAdmin(makeEnv({ firebaseServiceAccountJson: malformedJson }), mock.deps);
    });

    assert.equal(res.status.configured, false);
    assert.equal(res.status.mode, 'init_error');
    assert.equal(res.status.errorCode, 'INVALID_SERVICE_ACCOUNT_JSON');
    assert.equal(mock.getInitCalled(), 0);

    const serializedStatus = JSON.stringify(res.status);
    assert.ok(!logs.includes(sentinel), 'Sentinel leaked into logs');
    assert.ok(!logs.includes('BEGIN PRIVATE KEY'), 'Private key marker leaked into logs');
    assert.ok(!logs.includes('INVALID_TOKEN'), 'JSON parser snippet leaked into logs');
    assert.ok(!serializedStatus.includes(sentinel), 'Sentinel leaked into status response');
    assert.ok(!serializedStatus.includes('BEGIN PRIVATE KEY'), 'Private key marker leaked into status');
  });

  // 7. Conflicting ADC and service-account settings + strict FIREBASE_USE_ADC parsing
  await test('Conflicting credential modes are rejected and invalid FIREBASE_USE_ADC throws', () => {
    const mock1 = createFakeDeps();
    const res1 = initializeFirebaseAdmin(
      makeEnv({
        firebaseServiceAccountJson: validSaJson(),
        firebaseUseAdc: true,
      }),
      mock1.deps,
    );
    assert.equal(res1.status.configured, false);
    assert.equal(res1.status.errorCode, 'CONFLICTING_CREDENTIAL_CONFIG');
    assert.equal(mock1.getInitCalled(), 0);

    const mock2 = createFakeDeps();
    const res2 = initializeFirebaseAdmin(
      makeEnv({
        firebaseServiceAccountJson: validSaJson(),
        googleApplicationCredentials: '/tmp/fake-adc.json',
      }),
      mock2.deps,
    );
    assert.equal(res2.status.configured, false);
    assert.equal(res2.status.errorCode, 'CONFLICTING_CREDENTIAL_CONFIG');
    assert.equal(mock2.getInitCalled(), 0);

    assert.throws(() => loadServerEnv({ FIREBASE_USE_ADC: 'maybe' }));
    assert.equal(loadServerEnv({ FIREBASE_USE_ADC: 'true' }).firebaseUseAdc, true);
    assert.equal(loadServerEnv({ FIREBASE_USE_ADC: 'false' }).firebaseUseAdc, false);
    assert.equal(loadServerEnv({ FIREBASE_USE_ADC: '' }).firebaseUseAdc, false);
  });

  // 8. ADC file consistency checks (missing file + mismatched project_id)
  await test('ADC rejects missing credential files and mismatched project IDs', () => {
    const mockMissing = createFakeDeps();
    const resMissing = initializeFirebaseAdmin(
      makeEnv({ googleApplicationCredentials: '/nonexistent/creds.json' }),
      mockMissing.deps,
    );
    assert.equal(resMissing.status.configured, false);
    assert.equal(resMissing.status.errorCode, 'CREDENTIAL_FILE_NOT_FOUND');
    assert.equal(mockMissing.getInitCalled(), 0);

    const mockMismatch = createFakeDeps();
    mockMismatch.deps.fileExists = () => true;
    mockMismatch.deps.readFile = () => JSON.stringify({ project_id: 'wrong-adc-project' });
    const resMismatch = initializeFirebaseAdmin(
      makeEnv({ googleApplicationCredentials: '/tmp/adc-wrong.json' }),
      mockMismatch.deps,
    );
    assert.equal(resMismatch.status.configured, false);
    assert.equal(resMismatch.status.errorCode, 'ADC_PROJECT_ID_MISMATCH');
    assert.equal(mockMismatch.getInitCalled(), 0);

    const mockQuotaMismatch = createFakeDeps();
    mockQuotaMismatch.deps.fileExists = () => true;
    mockQuotaMismatch.deps.readFile = () => JSON.stringify({ quota_project_id: 'wrong-quota-project' });
    const resQuota = initializeFirebaseAdmin(
      makeEnv({ googleApplicationCredentials: '/tmp/adc-quota-wrong.json' }),
      mockQuotaMismatch.deps,
    );
    assert.equal(resQuota.status.configured, false);
    assert.equal(resQuota.status.errorCode, 'ADC_PROJECT_ID_MISMATCH');
    assert.equal(mockQuotaMismatch.getInitCalled(), 0);
  });

  // 9. Existing Admin app reuse reports neutral existing_app mode and rejects project mismatch
  await test('Existing Admin app reuse reports existing_app mode and rejects mismatched projectId', () => {
    const mockMatch = createFakeDeps();
    const existingMatch = {
      name: '[DEFAULT]',
      options: { projectId: 'magnificent-era-14flp' },
    } as unknown as App;
    mockMatch.deps.getApps = () => [existingMatch];

    const resMatch = initializeFirebaseAdmin(makeEnv(), mockMatch.deps);
    assert.equal(resMatch.status.configured, true);
    assert.equal(resMatch.status.mode, 'existing_app');
    assert.notEqual(resMatch.status.mode, 'service_account_json');
    assert.equal(mockMatch.getCapturedDatabaseId(), 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48');
    assert.equal(mockMatch.getInitCalled(), 0);

    const mockBad = createFakeDeps();
    const existingMismatch = {
      name: '[DEFAULT]',
      options: { projectId: 'other-project-999' },
    } as unknown as App;
    mockBad.deps.getApps = () => [existingMismatch];

    const resBad = initializeFirebaseAdmin(makeEnv(), mockBad.deps);
    assert.equal(resBad.status.configured, false);
    assert.equal(resBad.status.mode, 'init_error');
    assert.equal(resBad.status.errorCode, 'EXISTING_APP_PROJECT_MISMATCH');
    assert.equal(resBad.app, null);
    assert.equal(resBad.db, null);
  });

  // 10. Missing credentials & fail-closed authentication
  await test('Missing credentials fail closed across Admin SDK and HTTP auth middleware', async () => {
    resetFirebaseAdminCacheForTests();
    const env = makeEnv();
    const mock = createFakeDeps();
    const res = initializeFirebaseAdmin(env, mock.deps);
    assert.equal(res.status.configured, false);
    assert.equal(res.status.mode, 'not_configured');
    assert.equal(res.app, null);
    assert.equal(res.db, null);

    await assert.rejects(
      () => verifyFirebaseIdToken('hdr.pay.sig', env),
      FirebaseAdminNotConfiguredError,
    );

    const app = createServerApp({
      env,
      apiOptions: {
        authMiddleware: createAuthMiddleware({ env }),
      },
    });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    assert(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    try {
      const noAuth = await fetch(`${baseUrl}/api/admin/ping`);
      assert.equal(noAuth.status, 401);
      const validShape = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: 'Bearer hdr_a.pay_b.sig_c' },
      });
      assert.equal(validShape.status, 503);
      const health = await fetch(`${baseUrl}/api/health`);
      assert.equal(health.status, 200);
      const healthJson = await health.text();
      assert.ok(!healthJson.includes('magnificent-era-14flp'));
      assert.ok(!healthJson.includes('ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48'));
      assert.ok(!healthJson.includes('errorCode'));
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
      resetFirebaseAdminCacheForTests();
    }
  });

  // 11. Real loadServerEnv matches firebase-applet-config.json
  await test('Real loadServerEnv aligns with firebase-applet-config.json', () => {
    const env = loadServerEnv({});
    assert.equal(env.firebaseProjectId, env.clientFirebaseProjectId);
    assert.equal(env.firebaseDatabaseId, env.clientFirebaseDatabaseId);
    assert.equal(env.firebaseProjectId, 'magnificent-era-14flp');
    assert.equal(env.firebaseDatabaseId, 'ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48');
    assert.equal(env.firebaseUseAdc, false);
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nPhase 0B Firebase Admin Security Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal Firebase security test error:', err);
  process.exit(1);
});
