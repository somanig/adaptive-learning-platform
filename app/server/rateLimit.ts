export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

/**
 * Limits per bucket. Sign-in, question reports and exports are tighter than
 * ordinary reads and writes. A bucket not listed here is refused.
 */
export const LIMITS: Readonly<Record<string, RateLimitRule>> = {
  signIn: { limit: 6, windowMs: 60_000 },
  report: { limit: 5, windowMs: 60_000 },
  export: { limit: 3, windowMs: 3_600_000 },
  answer: { limit: 60, windowMs: 60_000 },
  tutor: { limit: 20, windowMs: 60_000 },
  write: { limit: 60, windowMs: 60_000 },
  read: { limit: 300, windowMs: 60_000 },
};

export interface LimitDecision {
  allowed: boolean;
  retryAfterMs: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/** In-process sliding window. Two keys are used per request: user and address. */
export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  public check(bucket: string, key: string, nowMs: number): LimitDecision {
    const rule = LIMITS[bucket];
    if (!rule) return { allowed: false, retryAfterMs: rule === undefined ? 0 : 1000 };
    const id = `${bucket}:${key}`;
    const existing = this.buckets.get(id);
    if (!existing || existing.resetAt <= nowMs) {
      this.buckets.set(id, { count: 1, resetAt: nowMs + rule.windowMs });
      this.prune(nowMs);
      return { allowed: true, retryAfterMs: 0 };
    }
    existing.count += 1;
    if (existing.count > rule.limit) {
      return { allowed: false, retryAfterMs: existing.resetAt - nowMs };
    }
    return { allowed: true, retryAfterMs: 0 };
  }

  public reset(): void {
    this.buckets.clear();
  }

  private prune(nowMs: number): void {
    if (this.buckets.size < 500) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= nowMs) this.buckets.delete(key);
    }
  }
}

/** Applies both a per-user and a per-address key; the first refusal wins. */
export function enforceLimit(
  limiter: RateLimiter,
  bucket: string,
  keys: readonly string[],
  nowMs: number,
): LimitDecision {
  for (const key of keys) {
    const decision = limiter.check(bucket, key, nowMs);
    if (!decision.allowed) return decision;
  }
  return { allowed: true, retryAfterMs: 0 };
}
