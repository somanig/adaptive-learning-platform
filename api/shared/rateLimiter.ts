export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

interface Bucket {
  windowStart: number;
  count: number;
}

export type Clock = () => number;

// Fixed-window limiter held in memory for one worker isolate. The rules are set
// by the caller; a key that has no rule is refused, so the default is closed.
export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly now: Clock;

  public constructor(
    private readonly rules: Readonly<Record<string, RateLimitRule>>,
    now: Clock = Date.now,
  ) {
    this.now = now;
  }

  public check(key: string, bucketName: string): RateLimitResult {
    const id = `${bucketName}:${key}`;
    const rule = this.rules[bucketName];
    if (!rule) return { allowed: false, remaining: 0, retryAfterMs: 60_000 };
    const current = this.now();
    const bucket = this.buckets.get(id);
    if (!bucket || current - bucket.windowStart >= rule.windowMs) {
      this.buckets.set(id, { windowStart: current, count: 1 });
      return { allowed: true, remaining: rule.limit - 1, retryAfterMs: 0 };
    }
    if (bucket.count >= rule.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(0, bucket.windowStart + rule.windowMs - current),
      };
    }
    bucket.count += 1;
    return { allowed: true, remaining: Math.max(0, rule.limit - bucket.count), retryAfterMs: 0 };
  }

  public reset(key: string, bucketName: string): void {
    this.buckets.delete(`${bucketName}:${key}`);
  }
}
