import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveFirebaseClientConfig } from '../src/lib/firebaseRuntimeConfig';

const baseConfig = {
  apiKey: 'development-key',
  authDomain: 'development.firebaseapp.com',
  projectId: 'development-project',
  appId: '1:1:web:development',
  storageBucket: 'development.appspot.com',
  messagingSenderId: '1',
  firestoreDatabaseId: '(default)',
};

const stagingEnv = {
  MODE: 'production',
  VITE_APP_ENV: 'staging',
  VITE_FIREBASE_API_KEY: 'staging-public-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'staging.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'staging-project',
  VITE_FIREBASE_APP_ID: '1:2:web:staging',
  VITE_FIREBASE_STORAGE_BUCKET: 'staging.appspot.com',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '2',
  VITE_FIRESTORE_DATABASE_ID: 'staging-db',
};

test('staging client config does not require a bootstrap administrator email', () => {
  const resolved = resolveFirebaseClientConfig(baseConfig, stagingEnv);
  assert.equal(resolved.environment, 'staging');
  assert.equal(resolved.firebaseConfig.projectId, 'staging-project');
  assert.equal(resolved.firestoreDatabaseId, 'staging-db');
});

test('production client config does not depend on administrator provisioning identity', () => {
  const resolved = resolveFirebaseClientConfig(baseConfig, {
    ...stagingEnv,
    VITE_APP_ENV: 'production',
    VITE_FIREBASE_PROJECT_ID: 'production-project',
    VITE_FIREBASE_AUTH_DOMAIN: 'production.firebaseapp.com',
    VITE_FIREBASE_APP_ID: '1:3:web:production',
    VITE_FIREBASE_STORAGE_BUCKET: 'production.appspot.com',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '3',
    VITE_FIRESTORE_DATABASE_ID: 'production-db',
  });
  assert.equal(resolved.environment, 'production');
  assert.equal(resolved.firebaseConfig.projectId, 'production-project');
});

test('staging and production fail closed when required Firebase client settings are missing', () => {
  const incomplete = { ...stagingEnv, VITE_FIREBASE_API_KEY: '' };
  assert.throws(
    () => resolveFirebaseClientConfig(baseConfig, incomplete),
    /VITE_FIREBASE_API_KEY/,
  );
});
