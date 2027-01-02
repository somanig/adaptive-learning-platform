import type { AdminStore } from '../admin';
import type { ContentStore } from '../content';
import type { HomeworkStore } from '../guardian';
import type { GuardianStore, LearnerRecords } from '../guardian';
import type { IdentityStore, TokenVerifier } from '../identity';
import type { MasteryStore } from '../learning';
import type { AnswerChecker, PracticeStore } from '../practice';
import { RateLimiter, type Monitor, type RateLimitRule, type SharedStore } from '../shared';
import type { WorkerEnv } from './env';
import type { AdminReads } from './reads/adminReads';
import type { PublicWebConfig } from './reads/webConfig';

export interface WorkerDeps {
  identityStore: IdentityStore;
  verifier: TokenVerifier;
  practiceStore: PracticeStore;
  contentStore: ContentStore;
  answerChecker: AnswerChecker;
  guardianStore: GuardianStore;
  homeworkStore: HomeworkStore;
  learnerRecords: LearnerRecords;
  // Mastery is read only through the learning module's store interface.
  learningStore: MasteryStore;
  sharedStore: SharedStore;
  adminStore: AdminStore;
  adminReads: AdminReads;
  rateLimiter: RateLimiter;
  monitor: Monitor;
  publicConfig?: PublicWebConfig;
  nowSeconds?: () => number;
  now?: () => Date;
}

// Rate limit buckets used by the route tables. Every route names one bucket.
// Login and report are tighter than the general write bucket.
export const RATE_LIMIT_RULES: Readonly<Record<string, RateLimitRule>> = {
  health: { limit: 300, windowMs: 60_000 },
  read: { limit: 120, windowMs: 60_000 },
  write: { limit: 30, windowMs: 60_000 },
  login: { limit: 10, windowMs: 60_000 },
  report: { limit: 5, windowMs: 60_000 },
};

export function createRateLimiter(): RateLimiter {
  return new RateLimiter(RATE_LIMIT_RULES);
}

// Clock used for read summaries. Tests inject a fixed date.
export function currentTime(deps: WorkerDeps): Date {
  return deps.now ? deps.now() : new Date();
}

// The production stores are Turso adapters from TASK-021 and TASK-022. Those
// adapters are not on main yet, so the production entry fails closed: health
// still answers, and every other route gets a safe 503 until stores are wired.
export function createDepsFromEnv(_env: WorkerEnv): WorkerDeps | null {
  return null;
}
