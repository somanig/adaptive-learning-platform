// Shared helper for the MEDHORA browser tests.
//
// The MEDHORA screens sign in with Google. The tests cannot do that, and must not
// touch a real Firebase project, so they write the auth state the Firebase SDK
// would have written after a successful sign-in, and answer the two token
// endpoints with made-up tokens. The token is opaque to the Worker under test:
// the e2e server accepts any token whose payload names the uid.

export const SYNTHETIC_API_KEY = 'synthetic-api-key';
export const SYNTHETIC_PROJECT_ID = 'synthetic-project';
export const SYNTHETIC_EMAIL = 'sample.learner@example.test';

function base64Url(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function syntheticToken(uid) {
  const now = Math.floor(Date.now() / 1000);
  return [
    base64Url({ alg: 'RS256', typ: 'JWT', kid: 'synthetic' }),
    base64Url({
      sub: uid,
      user_id: uid,
      email: SYNTHETIC_EMAIL,
      email_verified: true,
      iat: now,
      auth_time: now,
      exp: now + 3600,
      aud: SYNTHETIC_PROJECT_ID,
      iss: `https://securetoken.google.com/${SYNTHETIC_PROJECT_ID}`,
      firebase: { sign_in_provider: 'google.com', identities: { email: [SYNTHETIC_EMAIL] } },
    }),
    'synthetic',
  ].join('.');
}

function signInPayload(uid, displayName) {
  return {
    kind: 'identitytoolkit#VerifyAssertionResponse',
    localId: uid,
    email: SYNTHETIC_EMAIL,
    emailVerified: true,
    displayName,
    idToken: syntheticToken(uid),
    refreshToken: 'synthetic-refresh-token',
    expiresIn: '3600',
    registered: true,
  };
}

// Writes the record the Firebase SDK keeps in IndexedDB after a sign-in.
async function seedAuthState(page, { uid, displayName }) {
  await page.addInitScript(
    async ({ apiKey, token, record }) => {
      const open = () => new Promise((resolve, reject) => {
        const request = indexedDB.open('firebaseLocalStorageDb', 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('firebaseLocalStorage')) {
            db.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const db = await open();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('firebaseLocalStorage', 'readwrite');
        transaction.objectStore('firebaseLocalStorage').put({
          fbase_key: `firebase:authUser:${apiKey}:[DEFAULT]`,
          value: record,
        });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
      db.close();
      window.__medhoraE2eAuthReady = true;
      void token;
    },
    {
      apiKey: SYNTHETIC_API_KEY,
      token: syntheticToken(uid),
      record: {
        uid,
        email: SYNTHETIC_EMAIL,
        emailVerified: true,
        displayName,
        isAnonymous: false,
        photoURL: null,
        providerData: [{
          providerId: 'google.com',
          uid: SYNTHETIC_EMAIL,
          displayName,
          email: SYNTHETIC_EMAIL,
          photoURL: null,
        }],
        stsTokenManager: {
          refreshToken: 'synthetic-refresh-token',
          accessToken: syntheticToken(uid),
          expirationTime: Date.now() + 60 * 60 * 1000,
        },
        createdAt: String(Date.now()),
        lastLoginAt: String(Date.now()),
        apiKey: SYNTHETIC_API_KEY,
        appName: '[DEFAULT]',
      },
    },
  );
}

export async function installSyntheticSignIn(page, { uid, displayName }) {
  await seedAuthState(page, { uid, displayName });

  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': '*',
  };
  const respond = async (route, body) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors, body: '' });
      return;
    }
    await route.fulfill({
      status: 200,
      headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  };
  const user = { localId: uid, email: SYNTHETIC_EMAIL, emailVerified: true, displayName };
  await page.route('https://identitytoolkit.googleapis.com/**', (route) =>
    respond(route, { users: [user], ...signInPayload(uid, displayName) }));
  await page.route('https://securetoken.googleapis.com/**', (route) => respond(route, {
    access_token: syntheticToken(uid),
    id_token: syntheticToken(uid),
    refresh_token: 'synthetic-refresh-token',
    expires_in: '3600',
    token_type: 'Bearer',
    user_id: uid,
    project_id: SYNTHETIC_PROJECT_ID,
  }));

  // The screens ask for /api/config before they start Firebase. Hold that reply
  // until the seeded sign-in is in place, so the app never sees a signed-out start.
  await page.route('**/api/config', async (route) => {
    await page.waitForFunction(() => window.__medhoraE2eAuthReady === true, undefined, { timeout: 15_000 });
    await route.continue();
  });
}

export function apiHeaders(uid) {
  return { Authorization: `Bearer ${syntheticToken(uid)}` };
}
