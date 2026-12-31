import type { GuardianStore } from '../guardian';
import type { IdentityStore, TokenVerifier } from '../identity';
import type { AnswerChecker, PracticeStore } from '../practice';
import { RateLimiter, type RateLimitRule, type SharedStore } from '../shared';
import type { WorkerEnv } from './env';

export interface WorkerDeps {
  identityStore: IdentityStore;
  verifier: TokenVerifier;
  practiceStore: PracticeStore;
  answerChecker: AnswerChecker;
  guardianStore: GuardianStore;
  sharedStore: SharedStore;
  rateLimiter: RateLimiter;
  nowSeconds?: () => number;
}

// Rate limit buckets used by the route tables. A route names a bucket and the
// shared limiter applies these rules; an unknown bucket is refused.
export const RATE_LIMIT_RULES: Readonly<Record<string, RateLimitRule>> = {
  read: { limit: 120, windowMs: 60_000 },
  write: { limit: 30, windowMs: 60_000 },
};

export function createRateLimiter(): RateLimiter {
  return new RateLimiter(RATE_LIMIT_RULES);
}

// The production stores are Turso adapters from TASK-021 and TASK-022. Those
// adapters are not on main yet, so the production entry fails closed: health
// still answers, and every other route gets a safe 503 until stores are wired.
export function createDepsFromEnv(_env: WorkerEnv): WorkerDeps | null {
  return null;
}
