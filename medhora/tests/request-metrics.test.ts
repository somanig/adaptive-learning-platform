import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestMetrics, recordRequest, type WaitUntil } from '../worker/requestMetrics';
import { METRIC_NAMES } from '../../api/shared/metrics';
import { createWorker } from '../worker/index';

const START = Date.parse('2027-01-01T12:00:00.000Z');
const env = { ENVIRONMENT: 'test' };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function request(path = '/api/health'): Request {
  return new Request('https://medhora.test' + path);
}

async function drain(promises: Promise<unknown>[]): Promise<void> {
  await Promise.all(promises);
}

describe('request metrics in the MEDHORA worker', () => {
  let clock = START;
  let metrics: RequestMetrics;
  let logged: string[];

  beforeEach(() => {
    clock = START;
    metrics = new RequestMetrics(() => clock);
    logged = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => { logged.push(String(line)); });
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => { logged.push(String(line)); });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('returns the handler response unchanged and records one sample', async () => {
    const response = await recordRequest(metrics, request(), env, undefined, async () => json(200, { ok: true }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(metrics.sampleCount).toBe(1);
    const summary = metrics.snapshot(clock);
    expect(summary.requests).toBe(0); // health is measured but kept out of the alert summary
  });

  it('logs one structured line per request with a fixed route label', async () => {
    const response = await recordRequest(metrics, request('/api/practice/next'), env, undefined, async () => json(200, { ok: true }));
    expect(response.status).toBe(200);

    const parsed = logged.map((line) => JSON.parse(line) as { name: string; route: string; status: number });
    expect(parsed[0]?.name).toBe(METRIC_NAMES.request);
    expect(parsed[0]?.route).toBe('practice.next');
    expect(parsed[0]?.status).toBe(200);
  });

  it('counts a server error and raises the error-rate alert at the threshold', async () => {
    for (let index = 0; index < 19; index += 1) {
      clock += 1000;
      await recordRequest(metrics, request('/api/me/summary'), env, undefined, async () => json(200, { ok: true }));
    }
    clock += 1000;
    await recordRequest(metrics, request('/api/me/summary'), env, undefined, async () => json(500, { error: 'Database not configured.' }));

    const summary = metrics.snapshot(clock);
    expect(summary.requests).toBe(20);
    expect(summary.errors).toBe(1);
    expect(summary.errorRate).toBe(0.05);

    const alertLines = logged.map((line) => JSON.parse(line) as { name: string; ruleId?: string })
      .filter((line) => line.name === METRIC_NAMES.alertRaised);
    expect(alertLines).toHaveLength(1);
    expect(alertLines[0]?.ruleId).toBe('error-rate-high');
  });

  it('does not repeat the same alert on every later request', async () => {
    for (let index = 0; index < 12; index += 1) {
      clock += 1000;
      await recordRequest(metrics, request('/api/me/summary'), env, undefined, async () => json(401, { error: 'Sign in.' }));
    }

    const raised = logged.map((line) => JSON.parse(line) as { name: string })
      .filter((line) => line.name === METRIC_NAMES.alertRaised);
    expect(raised.length).toBeGreaterThanOrEqual(1);
    expect(raised.length).toBeLessThan(12);
    expect(metrics.snapshot(clock).signInFailures).toBe(12);
  });

  it('marks a consent refusal so it can be counted without reading child data', async () => {
    await recordRequest(metrics, request('/api/practice/next'), env, undefined, async () =>
      json(403, { error: 'Guardian consent is required before practising.', code: 'CONSENT_REQUIRED' }));

    expect(metrics.snapshot(clock).consentBlocks).toBe(1);
    const consentLine = logged.map((line) => JSON.parse(line) as { name: string; route: string })
      .find((line) => line.name === METRIC_NAMES.consentBlocked);
    expect(consentLine?.route).toBe('practice.next');
  });

  it('counts the guardian analytics consent refusal the same way', async () => {
    await recordRequest(metrics, request('/api/guardian/children/sample-child/picks'), env, undefined, async () =>
      json(403, { error: 'Learning insights require active analytics consent.', code: 'ANALYTICS_CONSENT_REQUIRED' }));

    expect(metrics.snapshot(clock).consentBlocks).toBe(1);
  });

  it('does not treat an ordinary refusal as a consent block', async () => {
    await recordRequest(metrics, request('/api/me/curriculum'), env, undefined, async () => json(403, { error: 'Not your child.' }));
    expect(metrics.snapshot(clock).consentBlocks).toBe(0);
  });

  it('records a failed handler as a server error and rethrows it', async () => {
    await expect(recordRequest(metrics, request('/api/me/summary'), env, undefined, async () => {
      throw new Error('boom');
    })).rejects.toThrow('boom');

    const summary = metrics.snapshot(clock);
    expect(summary.requests).toBe(1);
    expect(summary.errors).toBe(1);
  });

  it('sends one alert payload to the webhook, with no personal data in it', async () => {
    const calls: { url: string; body: string }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: { body: string }) => {
      calls.push({ url, body: init.body });
      return new Response(null, { status: 204 });
    }));
    const pending: Promise<unknown>[] = [];
    const ctx: WaitUntil = { waitUntil: (promise) => pending.push(promise) };

    for (let index = 0; index < 10; index += 1) {
      clock += 1000;
      await recordRequest(metrics, request('/api/practice/answer'), { ...env, ALERT_WEBHOOK_URL: 'https://alerts.test/hook' }, ctx, async () =>
        json(401, { error: 'Sign in with a valid Google account.' }));
    }
    await drain(pending);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('https://alerts.test/hook');
    const payload = JSON.parse(calls[0]!.body) as { alerts: { ruleId: string; observed: number; threshold: number }[] };
    expect(payload.alerts[0]).toMatchObject({ ruleId: 'signin-failures-spike', observed: 10, threshold: 10 });
    for (const banned of ['@', 'uid', 'child', 'email', 'learner', 'answer']) {
      expect(calls[0]!.body.toLowerCase()).not.toContain(banned === '@' ? '@' : banned);
    }
  });

  it('stays quiet when no alert receiver is configured', async () => {
    const send = vi.fn();
    vi.stubGlobal('fetch', send);

    for (let index = 0; index < 10; index += 1) {
      clock += 1000;
      await recordRequest(metrics, request('/api/practice/answer'), env, undefined, async () => json(401, { error: 'Sign in.' }));
    }

    expect(send).not.toHaveBeenCalled();
    expect(logged.some((line) => line.includes(METRIC_NAMES.alertRaised))).toBe(true);
  });

  it('keeps serving when the alert receiver fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('receiver down'); }));
    const pending: Promise<unknown>[] = [];
    const ctx: WaitUntil = { waitUntil: (promise) => pending.push(promise) };

    for (let index = 0; index < 10; index += 1) {
      clock += 1000;
      const response = await recordRequest(metrics, request('/api/practice/answer'), { ...env, ALERT_WEBHOOK_URL: 'https://alerts.test/hook' }, ctx, async () =>
        json(401, { error: 'Sign in.' }));
      expect(response.status).toBe(401);
    }
    await drain(pending);
  });

  it('measures every request that passes through the worker entry point', async () => {
    const worker = createWorker(async () => 'firebase-user-1');
    const response = await worker.fetch(request('/api/health'), { ENVIRONMENT: 'test' });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, service: 'medhora-worker' });
    const line = logged.map((entry) => JSON.parse(entry) as { name: string; route: string; status: number })[0];
    expect(line).toMatchObject({ name: METRIC_NAMES.request, route: 'health', status: 200 });
  });
});
