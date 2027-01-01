import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import type { Client } from '@libsql/client/web';
import type { Env } from './env';
import { getDb } from './db';
import { handleGuardianRoute, hasActiveConsent } from './guardian';
import { computePoints, computeDailyStreak } from './pointsStreak';
import { generateQuestion, checkAnswer } from '../shared/questionGenerator';
import type { Question, CurriculumRow } from '../shared/questionGenerator';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Verify = (token: string, project: string) => Promise<string>;
type Db = Pick<Client, 'execute' | 'close'>;
let certificates: { keys: Record<string, string>; expires: number } | undefined;
let certificateRequest: Promise<void> | undefined;
let lastKeyRefresh = 0;
const importedKeys = new Map<string, Awaited<ReturnType<typeof importX509>>>();

async function refreshCertificates(): Promise<void> {
  const response = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  if (!response.ok) throw new Error('Firebase signing keys unavailable');
  const keys = await response.json() as Record<string, string>;
  const maxAge = Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1] ?? 300);
  certificates = { keys, expires: Date.now() + Math.max(30, Math.min(maxAge, 86400)) * 1000 };
  lastKeyRefresh = Date.now();
  importedKeys.clear();
}

export async function verifyFirebaseToken(token: string, project: string): Promise<string> {
  const header = decodeProtectedHeader(token);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Invalid token header');
  if (!certificates || certificates.expires <= Date.now() ||
      (!certificates.keys[header.kid] && Date.now() - lastKeyRefresh > 60000)) {
    certificateRequest ??= refreshCertificates().finally(() => { certificateRequest = undefined; });
    await certificateRequest;
  }
  const certificate = certificates?.keys[header.kid];
  if (!certificate) throw new Error('Unknown Firebase signing key');
  let key = importedKeys.get(header.kid);
  if (!key) {
    key = await importX509(certificate, 'RS256');
    importedKeys.set(header.kid, key);
  }
  const { payload } = await jwtVerify(token, key, {
    algorithms: ['RS256'],
    issuer: `https://securetoken.google.com/${project}`,
    audience: project,
    requiredClaims: ['exp', 'iat', 'sub', 'auth_time', 'email_verified'],
  });
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== project || payload.email_verified !== true ||
      typeof payload.sub !== 'string' || !payload.sub.length || payload.sub.length > 128 ||
      typeof payload.iat !== 'number' || payload.iat > now ||
      typeof payload.auth_time !== 'number' || payload.auth_time > now) {
    throw new Error('Invalid Firebase token claims');
  }
  return payload.sub;
}

async function authenticatedUid(request: Request, env: Env, verify: Verify): Promise<string | null> {
  if (!env.FIREBASE_PROJECT_ID) return null;
  const match = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/);
  const token = match?.[1];
  if (!token) return null;
  try {
    return await verify(token, env.FIREBASE_PROJECT_ID);
  } catch {
    return null;
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

function firebaseWebConfig(env: Env): Record<string, string> | null {
  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_WEB_CONFIG) return null;
  try {
    const value = JSON.parse(env.FIREBASE_WEB_CONFIG) as Record<string, unknown>;
    if (value.projectId !== env.FIREBASE_PROJECT_ID ||
        typeof value.apiKey !== 'string' || typeof value.authDomain !== 'string' ||
        typeof value.appId !== 'string') return null;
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

type MedhoraProfile = {
  persona: 'student' | 'parent' | 'teacher';
  fullName: string;
  age: number;
  primaryLevel: number;
  mathsPathway: 'standard' | 'foundation' | null;
  practiseAsStudent: boolean;
};

function profileFromRow(row: Record<string, unknown>): MedhoraProfile {
  return {
    persona: String(row.persona) as MedhoraProfile['persona'],
    fullName: String(row.full_name),
    age: Number(row.age),
    primaryLevel: Number(row.primary_level),
    mathsPathway: row.maths_pathway === null ? null : String(row.maths_pathway) as 'standard' | 'foundation',
    practiseAsStudent: Number(row.practise_as_student) === 1,
  };
}

async function handl