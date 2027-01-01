import type { GuardedIdentity } from '../identity';
import type { Monitor, RateLimiter, RateLimitResult } from '../shared';
import { recordRateLimitBlocked } from '../shared';

export type RateLimitKeyType = 'user' | 'ip';

export interface RateLimitSubject {
  key: string;
  keyType: RateLimitKeyType;
}

// Signed-in callers are limited by their verified user id. Public callers are
// limited by the client IP that Cloudflare puts on the request.
export function rateLimitSubject(identity: GuardedIdentity | null, request: Request): RateLimitSubject {
  if (identity) return { key: `user:${identity.userId}`, keyType: 'user' };
  return { key: `ip:${clientIp(request)}`, keyType: 'ip' };
}

function clientIp(request: Request): string {
  const header = request.headers.get('CF-Connecting-IP');
  const ip = header === null ? '' : header.trim();
  if (ip.length === 0 || ip.length > 64) return 'unknown';
  return ip;
}

export interface RateLimitOutcome {
  result: RateLimitResult;
  bucket: string;
  keyType: RateLimitKeyType;
}

// Runs the shared limiter for one route. A blocked request writes one
// monitoring event with the route and bucket only: never the user id or IP.
export function checkRateLimit(
  limiter: RateLimiter,
  monitor: Monitor,
  routeId: string,
  bucket: string,
  subject: RateLimitSubject,
): RateLimitOutcome {
  const result = limiter.check(subject.key, bucket);
  if (!result.allowed) {
    recordRateLimitBlocked(monitor, routeId, bucket, subject.keyType);
  }
  return { result, bucket, keyType: subject.keyType };
}
