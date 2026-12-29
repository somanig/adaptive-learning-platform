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

test('staging and production client config do not require bootstrap admin email', () => {
  const staging = resolveFirebaseClientConfig(baseConfig, stagingEnv);
  assert.equal(staging.environment, 'staging');
  assert.equal(staging.firebaseConfig.projectId, 'staging-project');
  assert.equal(staging.firestoreDatabaseId, 'staging-db');

  const production = resolveFirebaseClientConfig(baseConfig, {
    ...stagingEnv,
    VITE_APP_ENV: 'production',
    VITE_FIREBASE_PROJECT_ID: 'production-project',
    VITE_FIREBASE_AUTH_DOMAIN: 'production.firebaseapp.com',
    VITE_FIREBASE_APP_ID: '1:3:web:production',
    VITE_FIREBASE_STORAGE_BUCKET: 'production.appspot.com',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '3',
    VITE_FIRESTORE_DATABASE_ID: 'production-db',
  });
  assert.equal(production.environment, 'production');
  assert.equal(production.firebaseConfig.projectId, 'production-project');
});

test('staging and production still fail closed when required Firebase settings are missing', () => {
  assert.throws(
    () => resolveFirebaseClientConfig(baseConfig, { ...stagingEnv, VITE_FIREBASE_API_KEY: '' }),
    /VITE_FIREBASE_API_KEY/,
  );
});
