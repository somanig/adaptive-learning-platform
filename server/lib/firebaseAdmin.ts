import fs from 'node:fs';
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type AppOptions,
  type Credential,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { loadServerEnv, type ServerEnvConfig } from './env';
import { logEvent } from './logger';

export type ServerUserRole = 'student' | 'parent' | 'reviewer' | 'admin';

export type FirebaseAdminMode =
  | 'service_account_json'
  | 'application_default'
  | 'existing_app'
  | 'not_configured'
  | 'init_error';

export type FirebaseAdminErrorCode =
  | 'CONFLICTING_CREDENTIAL_CONFIG'
  | 'INVALID_SERVICE_ACCOUNT_JSON'
  | 'SERVICE_ACCOUNT_MISSING_FIELDS'
  | 'MISSING_PROJECT_ID'
  | 'PROJECT_ID_MISMATCH'
  | 'DATABASE_ID_MISMATCH'
  | 'CREDENTIAL_FILE_NOT_FOUND'
  | 'ADC_PROJECT_ID_MISMATCH'
  | 'ADC_INIT_FAILED'
  | 'ADMIN_INIT_FAILED'
  | 'EXISTING_APP_PROJECT_MISMATCH';

export interface FirebaseAdminStatus {
  configured: boolean;
  mode: FirebaseAdminMode;
  projectId: string | null;
  databaseId: string | null;
  errorCode?: FirebaseAdminErrorCode;
  message: string;
}

export interface VerifiedServerAuth {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  role: ServerUserRole;
  claims: Record<string, unknown>;
}

interface ParsedServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface FirebaseAdminInitDeps {
  getApps?: () => App[];
  initializeApp?: (options?: AppOptions) => App;
  getFirestore?: (app: App, databaseId?: string) => Firestore;
  cert?: (serviceAccount: ServiceAccount) => Credential;
  applicationDefault?: () => Credential;
  fileExists?: (filePath: string) => boolean;
  readFile?: (filePath: string) => string;
}

const defaultDeps: Required<FirebaseAdminInitDeps> = {
  getApps,
  initializeApp: (options) => initializeApp(options),
  getFirestore: (app, databaseId) => (databaseId ? getFirestore(app, databaseId) : getFirestore(app)),
  cert: (sa) => cert(sa),
  applicationDefault: () => applicationDefault(),
  fileExists: (filePath) => fs.existsSync(filePath),
  readFile: (filePath) => fs.readFileSync(filePath, 'utf8'),
};

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let cachedStatus: FirebaseAdminStatus | null = null;

function buildInitError(
  env: ServerEnvConfig,
  errorCode: FirebaseAdminErrorCode,
  message: string,
  category: string,
): FirebaseAdminStatus {
  // Never log raw JSON, parser snippets, private keys, file paths, or unfiltered error messages.
  logEvent('error', 'Firebase Admin initialisation rejected', {
    errorCode,
    category,
  });
  return {
    configured: false,
    mode: 'init_error',
    projectId: env.firebaseProjectId,
    databaseId: env.firebaseDatabaseId,
    errorCode,
    message,
  };
}

function parseJsonRedacted(rawJson: string): { ok: true; value: Record<string, unknown> } | { ok: false } {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    // Intentionally discard the SyntaxError message — Node can embed raw JSON snippets inside it.
    return { ok: false };
  }
}

function parseServiceAccountJson(
  rawJson: string,
):
  | { ok: true; data: ParsedServiceAccount }
  | { ok: false; errorCode: 'INVALID_SERVICE_ACCOUNT_JSON' | 'SERVICE_ACCOUNT_MISSING_FIELDS' } {
  const parsed = parseJsonRedacted(rawJson);
  if (!parsed.ok) {
    return { ok: false, errorCode: 'INVALID_SERVICE_ACCOUNT_JSON' };
  }
  const obj = parsed.value;
  const projectId = typeof obj.project_id === 'string' ? obj.project_id.trim() : '';
  const clientEmail = typeof obj.client_email === 'string' ? obj.client_email.trim() : '';
  const privateKeyRaw = typeof obj.private_key === 'string' ? obj.private_key : '';

  if (!projectId || !clientEmail || !privateKeyRaw.includes('BEGIN')) {
    return { ok: false, errorCode: 'SERVICE_ACCOUNT_MISSING_FIELDS' };
  }

  return {
    ok: true,
    data: {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKeyRaw.replace(/\\n/g, '\n'),
    },
  };
}

function checkConfiguredIdentifiers(env: ServerEnvConfig): FirebaseAdminStatus | null {
  if (!env.firebaseProjectId) {
    return buildInitError(
      env,
      'MISSING_PROJECT_ID',
      'Firebase project ID is not configured.',
      'config_validation',
    );
  }
  if (env.clientFirebaseProjectId && env.firebaseProjectId !== env.clientFirebaseProjectId) {
    return buildInitError(
      env,
      'PROJECT_ID_MISMATCH',
      'Configured server Firebase project ID does not match firebase-applet-config.json.',
      'config_consistency',
    );
  }
  if (
    env.clientFirebaseDatabaseId &&
    env.firebaseDatabaseId &&
    env.firebaseDatabaseId !== env.clientFirebaseDatabaseId
  ) {
    return buildInitError(
      env,
      'DATABASE_ID_MISMATCH',
      'Configured server Firestore database ID does not match firebase-applet-config.json.',
      'config_consistency',
    );
  }
  return null;
}

function readAdcCredentialProjectId(
  filePath: string,
  deps: Required<FirebaseAdminInitDeps>,
): string | null {
  try {
    const raw = deps.readFile(filePath);
    const parsed = parseJsonRedacted(raw);
    if (!parsed.ok) return null;
    const obj = parsed.value;
    if (typeof obj.project_id === 'string' && obj.project_id.trim()) {
      return obj.project_id.trim();
    }
    if (typeof obj.quota_project_id === 'string' && obj.quota_project_id.trim()) {
      return obj.quota_project_id.trim();
    }
    return null;
  } catch {
    return null;
  }
}

export function initializeFirebaseAdmin(
  env: ServerEnvConfig,
  customDeps: FirebaseAdminInitDeps = {},
): { app: App | null; db: Firestore | null; status: FirebaseAdminStatus } {
  const deps: Required<FirebaseAdminInitDeps> = { ...defaultDeps, ...customDeps };

  const hasServiceAccountJson = Boolean(env.firebaseServiceAccountJson);
  const hasCredsFile = Boolean(env.googleApplicationCredentials);
  const hasAdcFlag = env.firebaseUseAdc;

  // Reject ambiguous or conflicting credential configurations instead of silently picking one.
  if (hasServiceAccountJson && (hasCredsFile || hasAdcFlag)) {
    return {
      app: null,
      db: null,
      status: buildInitError(
        env,
        'CONFLICTING_CREDENTIAL_CONFIG',
        'Conflicting Firebase Admin credential settings detected. Configure only FIREBASE_SERVICE_ACCOUNT_JSON or ADC (GOOGLE_APPLICATION_CREDENTIALS / FIREBASE_USE_ADC), not both.',
        'credential_conflict',
      ),
    };
  }

  // Reuse an already-initialised Admin app only after verifying project consistency.
  const existingApps = deps.getApps();
  if (existingApps.length > 0) {
    const existingApp = existingApps[0];
    const idError = checkConfiguredIdentifiers(env);
    if (idError) {
      return { app: null, db: null, status: idError };
    }

    const existingProjectId =
      typeof existingApp.options?.projectId === 'string' && existingApp.options.projectId.trim()
        ? existingApp.options.projectId.trim()
        : null;

    if (existingProjectId && existingProjectId !== env.firebaseProjectId) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          'EXISTING_APP_PROJECT_MISMATCH',
          'Existing Firebase Admin app targets a different project ID than configured.',
          'existing_app_consistency',
        ),
      };
    }

    const db = env.firebaseDatabaseId
      ? deps.getFirestore(existingApp, env.firebaseDatabaseId)
      : deps.getFirestore(existingApp);

    // Report a neutral mode instead of assuming service_account_json for externally initialised apps.
    const status: FirebaseAdminStatus = {
      configured: true,
      mode: 'existing_app',
      projectId: existingProjectId ?? env.firebaseProjectId,
      databaseId: env.firebaseDatabaseId,
      message: 'Firebase Admin reusing existing initialised app instance.',
    };
    return { app: existingApp, db, status };
  }

  // Mode 1: Explicit service account JSON from server secrets
  if (hasServiceAccountJson) {
    const idError = checkConfiguredIdentifiers(env);
    if (idError) {
      return { app: null, db: null, status: idError };
    }

    const parsed = parseServiceAccountJson(env.firebaseServiceAccountJson as string);
    if (!parsed.ok) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          parsed.errorCode,
          parsed.errorCode === 'INVALID_SERVICE_ACCOUNT_JSON'
            ? 'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.'
            : 'FIREBASE_SERVICE_ACCOUNT_JSON is missing required service account fields.',
          'service_account_validation',
        ),
      };
    }

    const sa = parsed.data;
    if (sa.project_id !== env.firebaseProjectId) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          'PROJECT_ID_MISMATCH',
          'Service account project_id does not match the configured Firebase project ID.',
          'service_account_consistency',
        ),
      };
    }

    if (env.clientFirebaseProjectId && sa.project_id !== env.clientFirebaseProjectId) {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          'PROJECT_ID_MISMATCH',
          'Service account project_id does not match firebase-applet-config.json.',
          'service_account_consistency',
        ),
      };
    }

    try {
      const serviceAccount: ServiceAccount = {
        projectId: sa.project_id,
        clientEmail: sa.client_email,
        privateKey: sa.private_key,
      };
      const app = deps.initializeApp({
        credential: deps.cert(serviceAccount),
        projectId: sa.project_id,
      });
      const db = env.firebaseDatabaseId
        ? deps.getFirestore(app, env.firebaseDatabaseId)
        : deps.getFirestore(app);
      const status: FirebaseAdminStatus = {
        configured: true,
        mode: 'service_account_json',
        projectId: sa.project_id,
        databaseId: env.firebaseDatabaseId,
        message: 'Firebase Admin initialised via FIREBASE_SERVICE_ACCOUNT_JSON.',
      };
      logEvent('info', 'Firebase Admin initialised', {
        mode: status.mode,
        projectId: status.projectId,
        databaseId: status.databaseId,
      });
      return { app, db, status };
    } catch {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          'ADMIN_INIT_FAILED',
          'Firebase Admin failed to initialise with the supplied service account configuration.',
          'firebase_admin_init',
        ),
      };
    }
  }

  // Mode 2: Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS file or FIREBASE_USE_ADC=true)
  if (hasCredsFile || hasAdcFlag) {
    const idError = checkConfiguredIdentifiers(env);
    if (idError) {
      return { app: null, db: null, status: idError };
    }

    if (hasCredsFile) {
      const credsPath = env.googleApplicationCredentials as string;
      if (!deps.fileExists(credsPath)) {
        return {
          app: null,
          db: null,
          status: buildInitError(
            env,
            'CREDENTIAL_FILE_NOT_FOUND',
            'Configured GOOGLE_APPLICATION_CREDENTIALS file could not be found.',
            'adc_validation',
          ),
        };
      }

      const adcProjectId = readAdcCredentialProjectId(credsPath, deps);
      if (
        adcProjectId &&
        (adcProjectId !== env.firebaseProjectId ||
          (env.clientFirebaseProjectId && adcProjectId !== env.clientFirebaseProjectId))
      ) {
        return {
          app: null,
          db: null,
          status: buildInitError(
            env,
            'ADC_PROJECT_ID_MISMATCH',
            'ADC credential project ID does not match the configured Firebase project ID.',
            'adc_consistency',
          ),
        };
      }
    }

    try {
      const app = deps.initializeApp({
        credential: deps.applicationDefault(),
        projectId: env.firebaseProjectId ?? undefined,
      });
      const db = env.firebaseDatabaseId
        ? deps.getFirestore(app, env.firebaseDatabaseId)
        : deps.getFirestore(app);
      const status: FirebaseAdminStatus = {
        configured: true,
        mode: 'application_default',
        projectId: env.firebaseProjectId,
        databaseId: env.firebaseDatabaseId,
        message: 'Firebase Admin initialised via Google Cloud Application Default Credentials.',
      };
      logEvent('info', 'Firebase Admin initialised', {
        mode: status.mode,
        projectId: status.projectId,
        databaseId: status.databaseId,
      });
      return { app, db, status };
    } catch {
      return {
        app: null,
        db: null,
        status: buildInitError(
          env,
          'ADC_INIT_FAILED',
          'Firebase Admin Application Default Credentials failed to initialise.',
          'firebase_admin_adc_init',
        ),
      };
    }
  }

  // Fail closed when credentials are missing — never invent credentials or fake verification.
  return {
    app: null,
    db: null,
    status: {
      configured: false,
      mode: 'not_configured',
      projectId: env.firebaseProjectId,
      databaseId: env.firebaseDatabaseId,
      message:
        'Set FIREBASE_SERVICE_ACCOUNT_JSON or ADC (GOOGLE_APPLICATION_CREDENTIALS / FIREBASE_USE_ADC=true) to enable server-side token verification and Admin Firestore access.',
    },
  };
}

function initFirebaseAdminCached(env: ServerEnvConfig): FirebaseAdminStatus {
  if (cachedStatus) return cachedStatus;
  const result = initializeFirebaseAdmin(env);
  cachedApp = result.app;
  cachedDb = result.db;
  cachedStatus = result.status;
  return cachedStatus;
}

export function getFirebaseAdminStatus(env: ServerEnvConfig = loadServerEnv()): FirebaseAdminStatus {
  return initFirebaseAdminCached(env);
}

export function getAdminFirestore(env: ServerEnvConfig = loadServerEnv()): Firestore | null {
  const status = initFirebaseAdminCached(env);
  return status.configured ? cachedDb : null;
}

export class FirebaseAdminNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FirebaseAdminNotConfiguredError';
  }
}

export async function verifyFirebaseIdToken(
  idToken: string,
  env: ServerEnvConfig = loadServerEnv(),
): Promise<DecodedIdToken> {
  const status = initFirebaseAdminCached(env);
  if (!status.configured || !cachedApp) {
    throw new FirebaseAdminNotConfiguredError(status.message);
  }
  return getAuth(cachedApp).verifyIdToken(idToken, true);
}

/**
 * Authoritative server-side role resolution.
 * Never trusts role claims or headers supplied by the browser.
 */
export async function resolveServerRole(
  decoded: DecodedIdToken,
  env: ServerEnvConfig = loadServerEnv(),
): Promise<ServerUserRole> {
  const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : null;
  const emailVerified = decoded.email_verified === true;

  if (emailVerified && email && email === env.bootstrapAdminEmail) {
    return 'admin';
  }

  const db = getAdminFirestore(env);
  if (!db) {
    return 'student';
  }

  if (emailVerified) {
    const adminMarkerSnap = await db.doc(`admins/${decoded.uid}`).get();
    if (adminMarkerSnap.exists) {
      return 'admin';
    }
  }

  const roleSnap = await db.doc(`userRoles/${decoded.uid}`).get();
  if (roleSnap.exists) {
    const rawRole = roleSnap.data()?.role;
    if (rawRole === 'admin' && emailVerified) return 'admin';
    if (rawRole === 'reviewer' && emailVerified) return 'reviewer';
    if (rawRole === 'parent') return 'parent';
    if (rawRole === 'student') return 'student';
  }

  return 'student';
}

export function resetFirebaseAdminCacheForTests(): void {
  cachedApp = null;
  cachedDb = null;
  cachedStatus = null;
}
