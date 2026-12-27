import assert from 'node:assert/strict';
import http from 'node:http';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createServerApp } from '../server/app';
import { loadServerEnv, validateGeminiModel } from '../server/lib/env';
import type { ServerUserRole } from '../server/lib/firebaseAdmin';
import {
  GeminiServerAdapter,
  ServerMockAIProviderAdapter,
  createServerAIProvider,
  getGeminiFoundationStatus,
} from '../server/lib/geminiClient';
import { createAuthMiddleware, extractBearerToken } from '../server/middleware/auth';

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

async function withServer(
  app: ReturnType<typeof createServerApp>,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

function fakeToken(label: string): string {
  return `hdr_${label}.pay_${label}.sig_${label}`;
}

async function run(): Promise<void> {
  const baseEnv = loadServerEnv({
    PORT: '3000',
    NODE_ENV: 'development',
    APP_URL: 'https://allowed.example.com',
    GEMINI_API_KEY: 'test-only-synthetic-secret-value-never-exposed',
    GEMINI_MODEL: 'gemini-helium',
    GEMINI_USE_MOCK: 'false',
    FIREBASE_PROJECT_ID: 'test-project',
    FIREBASE_DATABASE_ID: 'test-db',
  });

  // 1. Token extraction sanity
  await test('extractBearerToken rejects missing, malformed, and non-JWT strings', () => {
    assert.equal(extractBearerToken(undefined), null);
    assert.equal(extractBearerToken(''), null);
    assert.equal(extractBearerToken('Basic abc.def.ghi'), null);
    assert.equal(extractBearerToken('Bearer not-a-jwt'), null);
    assert.equal(extractBearerToken('Bearer a.b.c extra'), null);
    const valid = fakeToken('1');
    assert.equal(extractBearerToken(`Bearer ${valid}`), valid);
  });

  // 2. Public health, security headers, CORS allowlist, unknown route JSON 404
  await test('GET /api/health succeeds with iframe-safe headers and zero leaked secrets', async () => {
    const app = createServerApp({
      env: baseEnv,
      apiOptions: {
        getAdminStatus: () => ({
          configured: false,
          mode: 'not_configured',
          projectId: baseEnv.firebaseProjectId,
          databaseId: baseEnv.firebaseDatabaseId,
          message: 'Not configured',
        }),
      },
    });
    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://allowed.example.com' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-powered-by'), null);
      assert.equal(res.headers.get('x-frame-options'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.equal(res.headers.get('access-control-allow-origin'), 'https://allowed.example.com');
      assert.ok(res.headers.get('x-request-id'));

      const bodyText = await res.text();
      assert.ok(!bodyText.includes('test-only-synthetic-secret-value-never-exposed'));
      const json = JSON.parse(bodyText) as {
        status: string;
        capabilities: { firebaseAdmin: { configured: boolean }; geminiServer: { configured: boolean } };
      };
      assert.equal(json.status, 'ok');
      assert.equal(json.capabilities.firebaseAdmin.configured, false);
      assert.equal(json.capabilities.geminiServer.configured, true);
    });
  });

  await test('CORS rejects disallowed Origin on OPTIONS and never returns wildcard *', async () => {
    const app = createServerApp({ env: baseEnv });
    await withServer(app, async (baseUrl) => {
      const preflight = await fetch(`${baseUrl}/api/health`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example.com',
          'Access-Control-Request-Method': 'GET',
        },
      });
      assert.equal(preflight.status, 403);
      assert.equal(preflight.headers.get('access-control-allow-origin'), null);

      const getRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(getRes.headers.get('access-control-allow-origin'), null);
    });
  });

  await test('Unknown /api/* route returns structured JSON 404 without stack trace', async () => {
    const app = createServerApp({ env: baseEnv });
    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/does-not-exist`);
      assert.equal(res.status, 404);
      const body = (await res.json()) as { error: { code: string; requestId: string } };
      assert.equal(body.error.code, 'NOT_FOUND');
      assert.ok(body.error.requestId);
    });
  });

  // 3. Fail-closed auth behavior when Firebase Admin is unconfigured
  await test('Protected endpoints reject missing/malformed auth with 401 and fail closed with 503 when Admin SDK unconfigured', async () => {
    const unconfiguredAuth = createAuthMiddleware({
      env: baseEnv,
      getStatus: () => ({
        configured: false,
        mode: 'not_configured',
        projectId: baseEnv.firebaseProjectId,
        databaseId: baseEnv.firebaseDatabaseId,
        message: 'Not configured',
      }),
    });
    const app = createServerApp({
      env: baseEnv,
      apiOptions: { authMiddleware: unconfiguredAuth },
    });

    await withServer(app, async (baseUrl) => {
      const noHeader = await fetch(`${baseUrl}/api/auth/whoami`);
      assert.equal(noHeader.status, 401);
      const badHeader = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: 'Bearer not-a-valid-jwt' },
      });
      assert.equal(badHeader.status, 401);
      const validShapeButUnconfigured = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('unconf')}` },
      });
      assert.equal(validShapeButUnconfigured.status, 503);
      const errBody = (await validShapeButUnconfigured.json()) as { error: { code: string } };
      assert.equal(errBody.error.code, 'FIREBASE_ADMIN_NOT_CONFIGURED');
    });
  });

  // 4. Verified token pass-through + RBAC + anti-spoofing using injected test verifier
  await test('Valid authenticated requests pass middleware, spoofed role headers are ignored, and RBAC is enforced', async () => {
    const roleMap: Record<string, { uid: string; email: string; email_verified: boolean; role: ServerUserRole }> = {
      [fakeToken('student')]: { uid: 'u-student', email: 'student@example.com', email_verified: true, role: 'student' },
      [fakeToken('reviewer')]: { uid: 'u-reviewer', email: 'reviewer@example.com', email_verified: true, role: 'reviewer' },
      [fakeToken('unverified_admin')]: { uid: 'u-unv', email: 'admin@example.com', email_verified: false, role: 'admin' },
      [fakeToken('admin')]: { uid: 'u-admin', email: 'admin@example.com', email_verified: true, role: 'admin' },
    };

    const injectedAuth = createAuthMiddleware({
      env: baseEnv,
      verifyToken: async (idToken: string) => {
        const entry = roleMap[idToken];
        if (!entry) throw new Error('Token verification failed');
        return {
          uid: entry.uid,
          email: entry.email,
          email_verified: entry.email_verified,
          sub: entry.uid,
          iss: 'https://securetoken.google.com/test-project',
          aud: 'test-project',
          exp: Math.floor(Date.now() / 1000) + 3600,
          iat: Math.floor(Date.now() / 1000),
          auth_time: Math.floor(Date.now() / 1000),
          firebase: { identities: {}, sign_in_provider: 'google.com' },
        } as DecodedIdToken;
      },
      resolveRole: async (decoded: DecodedIdToken) => {
        const matched = Object.values(roleMap).find((e) => e.uid === decoded.uid);
        return matched ? matched.role : 'student';
      },
    });

    const app = createServerApp({
      env: baseEnv,
      apiOptions: { authMiddleware: injectedAuth },
    });

    await withServer(app, async (baseUrl) => {
      // Invalid token rejected with 401
      const badTok = await fetch(`${baseUrl}/api/auth/whoami`, {
        headers: { Authorization: `Bearer ${fakeToken('forged')}` },
      });
      assert.equal(badTok.status, 401);

      // Student passes /whoami, spoofed X-Role: admin is ignored, denied on reviewer & admin endpoints
      const studentWhoami = await fetch(`${baseUrl}/api/auth/whoami`, {
        headers: {
          Authorization: `Bearer ${fakeToken('student')}`,
          'X-Role': 'admin',
        },
      });
      assert.equal(studentWhoami.status, 200);
      const swJson = (await studentWhoami.json()) as { user: { role: string } };
      assert.equal(swJson.user.role, 'student');

      const studentRev = await fetch(`${baseUrl}/api/reviewer/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('student')}`, 'X-Role': 'admin' },
      });
      assert.equal(studentRev.status, 403);

      const studentAdm = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('student')}`, 'X-Role': 'admin' },
      });
      assert.equal(studentAdm.status, 403);

      // Unverified email denied on privileged endpoints even if role says admin
      const unvAdm = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('unverified_admin')}` },
      });
      assert.equal(unvAdm.status, 403);

      // Reviewer passes reviewer ping, denied on admin ping
      const revOk = await fetch(`${baseUrl}/api/reviewer/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
      });
      assert.equal(revOk.status, 200);
      const revAdm = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('reviewer')}` },
      });
      assert.equal(revAdm.status, 403);

      // Verified admin passes reviewer ping, admin ping, and AI status without exposing secret value
      const admOk = await fetch(`${baseUrl}/api/admin/ping`, {
        headers: { Authorization: `Bearer ${fakeToken('admin')}` },
      });
      assert.equal(admOk.status, 200);

      const aiRes = await fetch(`${baseUrl}/api/ai/status`, {
        headers: { Authorization: `Bearer ${fakeToken('admin')}` },
      });
      assert.equal(aiRes.status, 200);
      const aiText = await aiRes.text();
      assert.ok(!aiText.includes('test-only-synthetic-secret-value-never-exposed'));
      const aiJson = JSON.parse(aiText) as { ai: { configured: boolean; paidModelRequired: boolean } };
      assert.equal(aiJson.ai.configured, true);
      assert.equal(aiJson.ai.paidModelRequired, false);
    });
  });

  // 5. ServerMockAIProviderAdapter deterministic output & cancellation
  await test('ServerMockAIProviderAdapter returns deterministic JSON and respects AbortSignal', async () => {
    const mock = new ServerMockAIProviderAdapter();
    const okRes = await mock.generate({
      correlationId: 'corr-123',
      systemInstruction: 'Return JSON',
      input: 'Test prompt',
      jsonSchema: { type: 'object' },
    });
    assert.equal(okRes.status, 'OK');
    assert.equal(okRes.providerId, 'mock_server');
    assert.deepEqual(okRes.parsedJson, {
      mock: true,
      correlationId: 'corr-123',
      note: 'Deterministic mock server response — no external AI call made.',
    });

    const controller = new AbortController();
    controller.abort();
    const cancelledRes = await mock.generate({
      correlationId: 'corr-456',
      systemInstruction: 'Test',
      input: 'Test',
      signal: controller.signal,
    });
    assert.equal(cancelledRes.status, 'CANCELLED');
  });

  // 6. GeminiServerAdapter init without live call + deprecated model rejection
  await test('GeminiServerAdapter initialises without network call and rejects deprecated models', () => {
    assert.throws(() => validateGeminiModel('gemini-1.5-flash'));
    assert.throws(() => validateGeminiModel('gemini-2.0-flash'));
    assert.throws(() => validateGeminiModel('gemini-pro'));

    const adapter = new GeminiServerAdapter('synthetic-key-not-used-in-init', 'gemini-helium');
    assert.equal(adapter.providerId, 'gemini_server');
    assert.equal(adapter.model, 'gemini-helium');

    const status = getGeminiFoundationStatus(baseEnv);
    assert.equal(status.configured, true);
    assert.equal(status.mode, 'live_ready');
    assert.equal(status.paidModelRequired, false);

    const mockProvider = createServerAIProvider(baseEnv, { forceMock: true });
    assert.equal(mockProvider.providerId, 'mock_server');
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nPhase 0A Server Foundation Tests: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test harness error:', err);
  process.exit(1);
});
