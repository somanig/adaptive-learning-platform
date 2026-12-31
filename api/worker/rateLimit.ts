import type { GuardedIdentity } from '../identity';
import type { RateLimiter, RateLimitResult } from '../shared';

// Rate limit check through api/shared. Signed-in callers are limited by their
// verified user id; public routes share one anonymous bucket.
export function checkRateLimit(
  limiter: RateLimiter,
  bucket: string,
  identity: GuardedIdentity | null,
): RateLimitResult {
  const key = identity?.userId ?? 'anonymous';
  return limiter.check(key, bucket);
}
