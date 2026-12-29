import type { RequestHandler } from 'express';

interface LimitWindow { count: number; resetsAt: number }

export interface ApiRateLimitOptions {
  now?: () => number;
  windowMs?: number;
  generalLimit?: number;
  sensitiveLimit?: number;
  maxKeys?: number;
}

/** Per-process protection. Multi-instance deployments also need a shared edge limiter. */
export function createApiRateLimiter(options: ApiRateLimitOptions = {}): RequestHandler {
  const now = options.now ?? Date.now;
  const windowMs = options.windowMs ?? 60_000;
  const generalLimit = options.generalLimit ?? 300;
  const sensitiveLimit = options.sensitiveLimit ?? 30;
  const maxKeys = options.maxKeys ?? 10_000;
  if (![windowMs, generalLimit, sensitiveLimit, maxKeys].every((value) => Number.isSafeInteger(value) && value > 0)) {
    throw new Error('Rate limit settings must be positive integers.');
  }
  const windows = new Map<string, LimitWindow>();
  let nextSweep = 0;
  return (req, res, next) => {
    // Keep health probes available even when application traffic is limited.
    const path = req.path.toLowerCase().replace(/[/]$/, '');
    if (path === '/health' || path === '/ready') { next(); return; }
    const time = now();
    if (time >= nextSweep) {
      for (const [key, value] of windows) if (value.resetsAt <= time) windows.delete(key);
      nextSweep = time + windowMs;
    }
    const sensitive = req.method === 'POST' && (
      path === '/question-bank/select-p6' || path === '/question-bank/evaluate' || path === '/question-bank/draft/generate' ||
      /^\/question-bank\/generation-jobs\/[^/]+\/process$/.test(path)
    );
    const key = (sensitive ? 'sensitive:' : 'general:') + (req.ip ?? req.socket.remoteAddress ?? 'unknown');
    const limit = sensitive ? sensitiveLimit : generalLimit;
    let entry = windows.get(key);
    if (entry && entry.resetsAt <= time) { windows.delete(key); entry = undefined; }
    if (!entry && windows.size < maxKeys) {
      entry = { count: 0, resetsAt: time + windowMs };
      windows.set(key, entry);
    }
    if (!entry || entry.count >= limit) {
      const seconds = Math.max(1, Math.ceil(((entry?.resetsAt ?? time + windowMs) - time) / 1000));
      res.setHeader('Retry-After', String(seconds));
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } });
      return;
    }
    entry.count++;
    next();
  };
}
