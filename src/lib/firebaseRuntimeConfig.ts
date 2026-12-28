export type AppRuntimeEnvironment = 'development' | 'staging' | 'production';

export interface FirebaseRuntimeEnvironment {
  MODE?: string;
  VITE_APP_ENV?: string;
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_MEASUREMENT_ID?: string;
  VITE_FIRESTORE_DATABASE_ID?: string;
  VITE_BOOTSTRAP_ADMIN_EMAIL?: string;
}

const REQUIRED_CLIENT_CONFIG_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIRESTORE_DATABASE_ID',
  'VITE_BOOTSTRAP_ADMIN_EMAIL',
] as const;

/**
 * Resolve public Firebase client configuration without allowing a staging or
 * production build to silently connect to the repository's development project.
 * Firebase web configuration is public; private credentials must never use VITE_.
 */
export function resolveFirebaseClientConfig<T extends Record<string, string>>(
  baseConfig: T,
  env: FirebaseRuntimeEnvironment,
): { firebaseConfig: T; firestoreDatabaseId: string; environment: AppRuntimeEnvironment } {
  const rawEnvironment = env.VITE_APP_ENV?.trim() || 'development';
  if (!['development', 'staging', 'production'].includes(rawEnvironment)) {
    throw new Error('VITE_APP_ENV must be development, staging or production.');
  }
  const environment = rawEnvironment as AppRuntimeEnvironment;
  if (env.MODE && env.MODE !== 'development' && environment === 'development') {
    throw new Error('Production Vite builds must explicitly set VITE_APP_ENV to staging or production.');
  }

  const hasAnyOverride = REQUIRED_CLIENT_CONFIG_KEYS.some((key) => Boolean(env[key]?.trim()));
  if (environment === 'development' && !hasAnyOverride) {
    return {
      firebaseConfig: baseConfig,
      firestoreDatabaseId: baseConfig.firestoreDatabaseId || '(default)',
      environment,
    };
  }

  const missing = REQUIRED_CLIENT_CONFIG_KEYS.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`Firebase client configuration is incomplete: ${missing.join(', ')}.`);
  }

  const projectId = env.VITE_FIREBASE_PROJECT_ID!.trim();
  if (environment !== 'development' && projectId === baseConfig.projectId) {
    throw new Error('Staging and production must use a Firebase project separate from the repository development project.');
  }

  const firebaseConfig = {
    ...baseConfig,
    apiKey: env.VITE_FIREBASE_API_KEY!.trim(),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN!.trim(),
    projectId,
    appId: env.VITE_FIREBASE_APP_ID!.trim(),
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET!.trim(),
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID!.trim(),
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || '',
  } as T;

  return {
    firebaseConfig,
    firestoreDatabaseId: env.VITE_FIRESTORE_DATABASE_ID!.trim(),
    environment,
  };
}
