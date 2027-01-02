import { MemoryAdminStore, type AdminUser } from '../../admin';
import { MemoryContentStore } from '../../content';
import { MemoryHomeworkStore } from '../../guardian/memoryHomeworkStore';
import { MemoryGuardianStore, MemoryLearnerRecords } from '../../guardian';
import { MemoryIdentityStore, type IdentityProfile, type TokenVerifier } from '../../identity';
import { MemoryMasteryStore } from '../../learning';
import { defaultAnswerChecker, MemoryPracticeStore } from '../../practice';
import { MemoryMonitor, MemorySharedStore, RateLimiter, type RateLimitRule } from '../../shared';
import { createApp, type WorkerApp } from '../app';
import { RATE_LIMIT_RULES, type WorkerDeps } from '../deps';
import { buildRoutes } from '../routes';
import { MemoryAdminReads } from './memoryAdminReads';

export const NOW_SECONDS = 1_500;
export const VALID_TOKEN = 'header.payload.signature';

// Made-up sample ids only. No real names, emails, ages or learner data.
export const SAMPLE_PROFILES: readonly IdentityProfile[] = [
  { id: 'student-a', role: 'student' },
  { id: 'student-b', role: 'student' },
  { id: 'guardian-a', role: 'guardian' },
  { id: 'guardian-b', role: 'guardian' },
  { id: 'admin-a', role: 'admin' },
  { id: 'reviewer-a', role: 'reviewer' },
  { id: 'disabled-a', role: 'student', enabled: false },
];

const SAMPLE_ADMIN_USERS: readonly AdminUser[] = SAMPLE_PROFILES.map((profile) => ({
  id: profile.id,
  role: profile.role,
  enabled: profile.enabled !== false,
  createdAt: '2026-01-01T00:00:00.000Z',
}));

export const SAMPLE_LEARNER_PROFILE = {
  learnerId: 'student-a',
  persona: 'student',
  fullName: 'Sample Learner A',
  age: 10,
  primaryLevel: 4,
  mathsPathway: null,
  createdAt: null,
  updatedAt: null,
};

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
  content: MemoryContentStore;
  guardian: MemoryGuardianStore;
  learnerRecords: MemoryLearnerRecords;
  admin: MemoryAdminStore;
  learning: MemoryMasteryStore;
  adminReads: MemoryAdminReads;
  shared: MemorySharedStore;
  monitor: MemoryMonitor;
}

export function createTestApp(options: TestAppOptions = {}): TestApp {
  const identity = new MemoryIdentityStore({ profiles: SAMPLE_PROFILES });
  const practice = new MemoryPracticeStore();
  const content = new MemoryContentStore();
  const guardian = new MemoryGuardianStore();
  const learnerRecords = new MemoryLearnerRecords();
  const admin = new MemoryAdminStore({ users: SAMPLE_ADMIN_USERS });
  const learning = new MemoryMasteryStore();
  const adminReads = new MemoryAdminReads();
  const shared = new MemorySharedStore();
  const monitor = new MemoryMonitor();
  const rules = options.rules ?? RATE_LIMIT_RULES;
  const deps: WorkerDeps = {
    identityStore: identity,
    verifier: verifierFor(options.subject ?? 'student-a'),
    practiceStore: practice,
    contentStore: content,
    answerChecker: defaultAnswerChecker,
    guardianStore: guardian,
    homeworkStore: new MemoryHomeworkStore(),
    learnerRecords,
    learningStore: learning,
    sharedStore: shared,
    adminStore: admin,
    adminReads,
    rateLimiter: new RateLimiter(rules),
    monitor,
    nowSeconds: () => NOW_SECONDS,
    ...options.overrides,
  };
  return {
    app: createApp(buildRoutes(), deps),
    deps,
    identity,
    practice,
    content,
    guardian,
    learnerRecords,
    learning,
    admin,
    adminReads,
    shared,
    monitor: (deps.monitor as MemoryMonitor | undefined) ?? monitor,
  };
}

export function requestJson(
  path: string,
  method: string,
  token: string | null,
  body?: unknown,
  extraHeaders: Readonly<Record<string, string>> = {},
): Request {
  const headers: Record<string, string> = { ...extraHeaders };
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

// Seeds one learner session with two attempts (one correct, one incorrect).
export async function seedLearnerPractice(
  practice: MemoryPracticeStore,
  learnerId = 'student-a',
): Promise<void> {
  await practice.createSession({
    id: 'session-1',
    learnerId,
    kind: 'practice',
    objectiveId: 'obj-1',
    startedAt: '2026-01-06T09:00:00.000Z',
    endedAt: null,
  });
  await practice.createAttemptIfAbsent({
    id: 'attempt-1',
    sessionId: 'session-1',
    learnerId,
    itemId: null,
    generatedItemId: 'gen-1',
    response: '7',
    correct: true,
    outcome: 'correct',
    timeMs: 1_000,
    hintsUsed: 0,
    misconceptionCode: null,
    at: '2026-01-06T09:00:00.000Z',
  });
  await practice.createAttemptIfAbsent({
    id: 'attempt-2',
    sessionId: 'session-1',
    learnerId,
    itemId: null,
    generatedItemId: 'gen-2',
    response: '8',
    correct: false,
    outcome: 'incorrect',
    timeMs: 1_500,
    hintsUsed: 0,
    misconceptionCode: null,
    at: '2026-01-06T10:00:00.000Z',
  });
}

export const SAMPLE_NOW = (): Date => new Date('2026-01-06T12:00:00.000Z');
