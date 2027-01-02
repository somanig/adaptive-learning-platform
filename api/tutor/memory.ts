// In-memory ports for tests: exchange store, flag reader and rate limiter.

import type {
  FlagReader,
  TutorRateLimitDecision,
  TutorRateLimiter,
  TutorStore,
} from './ports';
import type { TutorExchangeLog } from './types';

function copy<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryTutorStore implements TutorStore {
  private readonly exchanges: TutorExchangeLog[] = [];
  private failWrites = false;
  private failReads = false;

  public setWritable(writable: boolean): void {
    this.failWrites = !writable;
  }

  public setReadable(readable: boolean): void {
    this.failReads = !readable;
  }

  public async saveExchange(entry: TutorExchangeLog): Promise<void> {
    if (this.failWrites) throw new Error('Tutor store is not writable.');
    this.exchanges.push(copy(entry));
  }

  public async listExchanges(): Promise<TutorExchangeLog[]> {
    if (this.failReads) throw new Error('Tutor store is not readable.');
    return this.exchanges.map(copy);
  }

  public count(): number {
    return this.exchanges.length;
  }
}

// Default off: an unknown or unset key reads as false. Can be set unreadable
// to prove the module fails closed.
export class MemoryFlagReader implements FlagReader {
  private readonly flags = new Map<string, boolean>();
  private unreadable = false;

  public constructor(initial: Record<string, boolean> = {}) {
    for (const [key, value] of Object.entries(initial)) {
      this.flags.set(key, value);
    }
  }

  public setFlag(key: string, enabled: boolean): void {
    this.flags.set(key, enabled);
  }

  public setUnreadable(unreadable: boolean): void {
    this.unreadable = unreadable;
  }

  public async isEnabled(key: string): Promise<boolean> {
    if (this.unreadable) throw new Error('Flag store is unreadable.');
    return this.flags.get(key) ?? false;
  }
}

// Fixed-window in-memory limiter. A fresh limit is created for every key.
export class MemoryTutorRateLimiter implements TutorRateLimiter {
  private readonly buckets = new Map<string, { windowStart: number; count: number }>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  public constructor(limit = 10, windowMs = 60_000, now: () => number = Date.now) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  public check(key: string): TutorRateLimitDecision {
    const current = this.now();
    const bucket = this.buckets.get(key);
    if (!bucket || current - bucket.windowStart >= this.windowMs) {
      this.buckets.set(key, { windowStart: current, count: 1 });
      return { allowed: true, retryAfterMs: 0 };
    }
    if (bucket.count >= this.limit) {
      return {
        allowed: false,
        retryAfterMs: Math.max(0, bucket.windowStart + this.windowMs - current),
      };
    }
    bucket.count += 1;
    return { allowed: true, retryAfterMs: 0 };
  }

  public reset(key: string): void {
    this.buckets.delete(key);
  }
}
