import fs from 'node:fs';
import path from 'node:path';

export interface ServerEnvConfig {
  port: number;
  host: string;
  nodeEnv: string;
  isProduction: boolean;
  appUrl: string | null;
  geminiApiKey: string | null;
  geminiModel: string;
  geminiUseMock: boolean;
  firebaseProjectId: string | null;
  firebaseDatabaseId: string | null;
  clientFirebaseProjectId: string | null;
  clientFirebaseDatabaseId: string | null;
  firebaseServiceAccountJson: string | null;
  googleApplicationCredentials: string | null;
  firebaseUseAdc: boolean;
  bootstrapAdminEmail: string;
}

interface ClientFirebaseDefaults {
  projectId?: string;
  firestoreDatabaseId?: string;
}

const DEFAULT_GEMINI_MODEL = 'gemini-helium';
const DEFAULT_BOOTSTRAP_ADMIN_EMAIL = 'gksomani@gmail.com';

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

function readClientFirebaseDefaults(source: Record<string, string | undefined> = process.env): ClientFirebaseDefaults {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return {};
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as ClientFirebaseDefaults;
    return {
      projectId: (source.FIREBASE_CLIENT_PROJECT_ID ?? source.VITE_FIREBASE_PROJECT_ID ?? '').trim() ||
        (typeof raw.projectId === 'string' && raw.projectId.trim() ? raw.projectId.trim() : undefined),
      firestoreDatabaseId:
        (source.FIREBASE_CLIENT_DATABASE_ID ?? source.VITE_FIRESTORE_DATABASE_ID ?? '').trim() ||
        (typeof raw.firestoreDatabaseId === 'string' && raw.firestoreDatabaseId.trim()
          ? raw.firestoreDatabaseId.trim()
          : undefined),
    };
  } catch {
    return {};
  }
}

export function validateGeminiModel(modelRaw: string | undefined): string {
  const candidate = (modelRaw ?? '').trim() || DEFAULT_GEMINI_MODEL;
  if (DEPRECATED_MODELS.has(candidate)) {
    throw new Error(`Unsupported deprecated Gemini model configured: ${candidate}`);
  }
  if (!/^[a-z0-9._-]+$/i.test(candidate)) {
    throw new Error('GEMINI_MODEL contains invalid characters.');
  }
  return candidate;
}

function parseStrictBooleanEnv(name: string, raw: string | undefined): boolean {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === '' || normalized === 'false') return false;
  if (normalized === 'true') return true;
  throw new Error(`${name} must be "true" or "false".`);
}

export function loadServerEnv(source: Record<string, string | undefined> = process.env): ServerEnvConfig {
  const defaults = readClientFirebaseDefaults(source);
  const repositoryDefaults = readClientFirebaseDefaults({});
  const parsedPort = Number.parseInt(source.PORT ?? '3000', 10);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3000;
  const nodeEnv = (source.NODE_ENV ?? 'development').trim();
  const geminiApiKey = (source.GEMINI_API_KEY ?? '').trim() || null;
  const geminiModel = validateGeminiModel(source.GEMINI_MODEL);
  const geminiUseMock = parseStrictBooleanEnv('GEMINI_USE_MOCK', source.GEMINI_USE_MOCK);
  const firebaseUseAdc = parseStrictBooleanEnv('FIREBASE_USE_ADC', source.FIREBASE_USE_ADC);

  const appUrlRaw = (source.APP_URL ?? '').trim();
  let appUrl: string | null = null;
  if (appUrlRaw && appUrlRaw !== 'MY_APP_URL') {
    try {
      const u = new URL(appUrlRaw);
      if (u.protocol === 'https:' || u.protocol === 'http:') {
        appUrl = u.origin;
      }
    } catch {
      appUrl = null;
    }
  }

  const bootstrapAdminEmailRaw = (source.BOOTSTRAP_ADMIN_EMAIL ?? '').trim().toLowerCase();
  if (nodeEnv === 'production') {
    if (!appUrl) throw new Error('APP_URL must be a valid http(s) origin in production.');
    if (!(source.FIREBASE_PROJECT_ID ?? '').trim()) {
      throw new Error('FIREBASE_PROJECT_ID must be explicitly configured in production.');
    }
    if (!(source.FIREBASE_DATABASE_ID ?? '').trim()) {
      throw new Error('FIREBASE_DATABASE_ID must be explicitly configured in production.');
    }
    if (!bootstrapAdminEmailRaw) {
      throw new Error('BOOTSTRAP_ADMIN_EMAIL must be explicitly configured in production.');
    }
    const clientBootstrapAdminEmail = (source.VITE_BOOTSTRAP_ADMIN_EMAIL ?? '').trim().toLowerCase();
    if (!clientBootstrapAdminEmail) {
      throw new Error('VITE_BOOTSTRAP_ADMIN_EMAIL must be explicitly configured in production.');
    }
    if (clientBootstrapAdminEmail !== bootstrapAdminEmailRaw) {
      throw new Error('Client and server bootstrap admin emails must match in production.');
    }
    if (!defaults.projectId || !defaults.firestoreDatabaseId) {
      throw new Error('Client Firebase project and database IDs must be explicitly configured in production.');
    }
    if (source.FIREBASE_PROJECT_ID?.trim() !== defaults.projectId) {
      throw new Error('Server and client Firebase project IDs must match in production.');
    }
    if (source.FIREBASE_DATABASE_ID?.trim() !== defaults.firestoreDatabaseId) {
      throw new Error('Server and client Firestore database IDs must match in production.');
    }
    if (repositoryDefaults.projectId && defaults.projectId === repositoryDefaults.projectId) {
      throw new Error('Production must not use the repository development Firebase project.');
    }
  }

  return {
    port,
    host: (source.HOST ?? '0.0.0.0').trim() || '0.0.0.0',
    nodeEnv,
    isProduction: nodeEnv === 'production',
    appUrl,
    geminiApiKey: geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY' ? geminiApiKey : null,
    geminiModel,
    geminiUseMock,
    firebaseProjectId: (source.FIREBASE_PROJECT_ID ?? '').trim() || defaults.projectId || null,
    firebaseDatabaseId: (source.FIREBASE_DATABASE_ID ?? '').trim() || defaults.firestoreDatabaseId || null,
    clientFirebaseProjectId: defaults.projectId ?? null,
    clientFirebaseDatabaseId: defaults.firestoreDatabaseId ?? null,
    firebaseServiceAccountJson: (source.FIREBASE_SERVICE_ACCOUNT_JSON ?? '').trim() || null,
    googleApplicationCredentials: (source.GOOGLE_APPLICATION_CREDENTIALS ?? '').trim() || null,
    firebaseUseAdc,
    bootstrapAdminEmail: bootstrapAdminEmailRaw || DEFAULT_BOOTSTRAP_ADMIN_EMAIL,
  };
}

export function getAllowedOrigins(env: ServerEnvConfig): Set<string> {
  const allowed = new Set<string>();
  if (env.appUrl) allowed.add(env.appUrl);
  if (!env.isProduction) {
    allowed.add(`http://localhost:${env.port}`);
    allowed.add(`http://127.0.0.1:${env.port}`);
  }
  return allowed;
}
