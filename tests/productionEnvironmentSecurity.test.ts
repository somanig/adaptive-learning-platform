import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';

const productionConfig = {
  NODE_ENV: 'production',
  APP_URL: 'https://staging.example.com/app',
  FIREBASE_PROJECT_ID: 'staging-project',
  FIREBASE_DATABASE_ID: 'staging-db',
  VITE_FIREBASE_PROJECT_ID: 'staging-project',
  VITE_FIRESTORE_DATABASE_ID: 'staging-db',
};

test('production rejects an HTTP APP_URL', () => {
  assert.throws(
    () => loadServerEnv({ ...productionConfig, APP_URL: 'http://staging.example.com' }),
    /APP_URL must be a valid http.*origin using HTTPS in production/,
  );
});

test('production accepts and normalizes an HTTPS APP_URL', () => {
  const env = loadServerEnv(productionConfig);
  assert.equal(env.appUrl, 'https://staging.example.com');
  assert.equal(env.isProduction, true);
});

async function withServer(
  app: ReturnType<typeof createServerApp>,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

test('production readiness returns 503 when Firebase Admin is unavailable', async () => {
  const env = loadServerEnv(productionConfig);
  const app = createServerApp({
    env,
    apiOptions: {
      checkFirestore: async () => false,
      getAdminStatus: () => ({
        configured: false,
        mode: 'not_configured',
        projectId: 'staging-project',
        databaseId: 'staging-db',
        message: 'Not configured',
      }),
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {
      status: 'not_ready',
      service: 'making-working-apps-api',
      dependencies: { firebaseAdmin: 'unavailable', firestore: 'unavailable', p6Content: 'managed_review' },
    });
  });
});

test('production readiness returns 200 when Firebase Admin is available', async () => {
  const env = loadServerEnv(productionConfig);
  const app = createServerApp({
    env,
    apiOptions: {
      checkFirestore: async () => true,
      checkP6Content: () => true,
      getAdminStatus: () => ({
        configured: true,
        mode: 'application_default',
        projectId: 'staging-project',
        databaseId: 'staging-db',
        message: 'Configured',
      }),
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ready',
      service: 'making-working-apps-api',
      dependencies: { firebaseAdmin: 'available', firestore: 'available', p6Content: 'fully_reviewed' },
    });
  });
});

test('production readiness returns 503 when Admin is configured but Firestore cannot be reached', async () => {
  const env = loadServerEnv(productionConfig);
  const app = createServerApp({
    env,
    apiOptions: {
      getAdminStatus: () => ({
        configured: true,
        mode: 'application_default',
        projectId: 'staging-project',
        databaseId: 'staging-db',
        message: 'Configured',
      }),
      checkFirestore: async () => false,
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {
      status: 'not_ready',
      service: 'making-working-apps-api',
      dependencies: { firebaseAdmin: 'available', firestore: 'unavailable', p6Content: 'managed_review' },
    });
  });
});

test('production readiness fails closed when the Firestore probe throws', async () => {
  const env = loadServerEnv(productionConfig);
  const app = createServerApp({
    env,
    apiOptions: {
      getAdminStatus: () => ({
        configured: true,
        mode: 'application_default',
        projectId: 'staging-project',
        databaseId: 'staging-db',
        message: 'Configured',
      }),
      checkFirestore: async () => {
        throw new Error('synthetic transport failure');
      },
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/ready`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      status: 'not_ready',
      service: 'making-working-apps-api',
      dependencies: { firebaseAdmin: 'available', firestore: 'unavailable', p6Content: 'managed_review' },
    });
  });
});

test('production remains available for review while P6 delivery is managed', async () => {
  const app = createServerApp({
    env: loadServerEnv(productionConfig),
    apiOptions: {
      checkFirestore: async () => true,
      checkP6Content: () => false,
      getAdminStatus: () => ({
        configured: true, mode: 'application_default', projectId: 'staging-project',
        databaseId: 'staging-db', message: 'Configured',
      }),
    },
  });
  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + '/api/ready');
    assert.equal(response.status, 200);
    const body = await response.json() as { dependencies: { p6Content: string } };
    assert.equal(body.dependencies.p6Content, 'managed_review');
  });
});
