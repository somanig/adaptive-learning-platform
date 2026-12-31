import { MemoryGuardianStore } from '../../guardian';
import { MemoryIdentityStore, type IdentityProfile, type TokenVerifier } from '../../identity';
import { defaultAnswerChecker, MemoryPracticeStore } from '../../practice';
import { MemorySharedStore, RateLimiter, type RateLimitRule } from '../../shared';
import { createApp, type WorkerApp } from '../app';
import type { WorkerDeps } from '../deps';
import { buildRoutes } from '../routes';

export const NOW_SECONDS = 1_500;
export const VALID_TOKEN = 'header.payload.signature';

// Made-up sample ids only. No real names, emails, ages or learner data.
export const SAMPLE_PROFILES: readonly IdentityProfile[] = [
  { id: 'student-a', role: 'student' },
  { id: 'student-b', role: 'student' },
  { id: 'guardian-a', role: 'guardian' },
  { id: 'guardian-b', role: 'guardian' },
  { id: 'admin-a', role: 'admin' },
  { id: 'disabled-a', role: 'student', enabled: false },
];

export function verifierFor(subject: string): TokenVerifier {
  return {
    async verify(token: string) {
      if (token !== VALID_TOKEN) throw new Error('invalid token');
      return { subject, issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true };
    },
  };
}

export interface TestAppOptions {
  subject?: string;
  rules?: Readonly<Record<string, RateLimitRule>>;
  overrides?: Partial<WorkerDeps>;
}

export interface TestApp {
  app: WorkerApp;
  deps: WorkerDeps;
  identity: MemoryIdentityStore;
  practice: MemoryPracticeStore;
  guardian: MemoryGuardianStore;
  shared: MemorySharedStore;
}

export function createTestApp(options: TestAppOptions = {}): TestApp {
  const identity = new MemoryIdentityStore({ profiles: SAMPLE_PROFILES });
  const practice = new MemoryPracticeStore();
  const guardian = new MemoryGuardianStore();
  const shared = new MemorySharedStore();
  const rules = options.rules ?? {
    read: { limit: 100, windowMs: 60_000 },
    write: { limit: 100, windowMs: 60_000 },
  };
  const deps: WorkerDeps = {
    identityStore: identity,
    verifier: verifierFor(options.subject ?? 'student-a'),
    practiceStore: practice,
    answerChecker: defaultAnswerChecker,
    guardianStore: guardian,
    sharedStore: shared,
    rateLimiter: new RateLimiter(rules),
    nowSeconds: () => NOW_SECONDS,
    ...options.overrides,
  };
  return { app: createApp(buildRoutes(), deps), deps, identity, practice, guardian, shared };
}

export function requestJson(
  path: string,
  method: string,
  token: string | null,
  body?: unknown,
): Request {
  const headers: Record<string, string> = {};
  if (token !== null) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return new Request(`https://api.test${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

export async function seedGuardianLink(
  guardian: MemoryGuardianStore,
  guardianId: string,
  learnerId: string,
): Promise<void> {
  const linkId = `link-${guardianId}-${learnerId}`;
  await guardian.createPendingLink({
    id: linkId,
    guardianId: null,
    learnerId,
    linkCode: 'ABC234',
    status: 'pending',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  await guardian.activateLink(linkId, guardianId, '2026-01-01T00:01:00.000Z');
  guardian.seedLearnerProfile({
    learnerId,
    persona: 'student',
    fullName: null,
    age: null,
    primaryLevel: null,
    mathsPathway: null,
    createdAt: null,
    updatedAt: null,
  });
}
