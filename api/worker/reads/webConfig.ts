import type { WorkerEnv } from '../env';

// Public Firebase web configuration served by GET /api/config. Only the four
// client fields leave the Worker; no secret and no server key is read here.
export interface PublicWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

// Returns null when the project id or web config is missing or malformed, so
// the route answers { configured: false } exactly like the MEDHORA Worker.
export function readPublicWebConfig(env: WorkerEnv): PublicWebConfig | null {
  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_WEB_CONFIG) return null;
  try {
    const value = JSON.parse(env.FIREBASE_WEB_CONFIG) as Record<string, unknown>;
    if (
      value.projectId !== env.FIREBASE_PROJECT_ID ||
      typeof value.apiKey !== 'string' ||
      typeof value.authDomain !== 'string' ||
      typeof value.appId !== 'string'
    ) {
      return null;
    }
    return {
      apiKey: value.apiKey,
      authDomain: value.authDomain,
      projectId: env.FIREBASE_PROJECT_ID,
      appId: value.appId,
    };
  } catch {
    return null;
  }
}
