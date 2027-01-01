import type { Env } from './env';
import {
  DEFAULT_WINDOW_MS,
  METRIC_NAMES,
  evaluateAlerts,
  routeLabel,
  safeFields,
  summariseSamples,
  type Alert,
  type MetricFields,
  type MetricsSummary,
  type RequestSample,
  type RouteLabel,
} from '../../api/shared/metrics';

// Records one metric sample per API request, writes one structured log line and
// raises the shared alert rules. A response is returned untouched and an error is
// rethrown, so monitoring can never change what a child sees.

const MAX_SAMPLES = 1000;
const ALERT_REPEAT_MS = 15 * 60_000;

export type WaitUntil = { waitUntil(promise: Promise<unknown>): void };

type Clock = () => number;

export class RequestMetrics {
  private samples: RequestSample[] = [];
  private raisedAt = new Map<string, number>();

  public constructor(private readonly now: Clock = Date.now) {}

  public record(sample: RequestSample): void {
    this.samples.push(sample);
    if (this.samples.length > MAX_SAMPLES) this.samples.splice(0, this.samples.length - MAX_SAMPLES);
  }

  public snapshot(nowMs: number = this.now(), windowMs = DEFAULT_WINDOW_MS): MetricsSummary {
    return summariseSamples(this.samples, { nowMs, windowMs });
  }

  // One alert per rule per repeat window, so a sustained fault does not send a
  // message on every request.
  public alertsNow(nowMs: number = this.now()): Alert[] {
    const raised = evaluateAlerts(this.snapshot(nowMs));
    const fresh = raised.filter((alert) => {
      const last = this.raisedAt.get(alert.ruleId);
      return last === undefined || nowMs - last >= ALERT_REPEAT_MS;
    });
    for (const alert of fresh) this.raisedAt.set(alert.ruleId, nowMs);
    return fresh;
  }

  public get sampleCount(): number {
    return this.samples.length;
  }

  public nowMs(): number {
    return this.now();
  }
}

function logLine(name: string, level: 'info' | 'warn' | 'error', fields: MetricFields): void {
  const body = JSON.stringify({ name, level, at: new Date().toISOString(), ...safeFields(fields) });
  if (level === 'info') console.log(body);
  else console.error(body);
}

async function blockedByConsent(response: Response): Promise<boolean> {
  if (response.status !== 403) return false;
  try {
    const body = await response.clone().json() as { code?: unknown };
    return body.code === 'CONSENT_REQUIRED' || body.code === 'ANALYTICS_CONSENT_REQUIRED';
  } catch {
    return false;
  }
}

function sendAlerts(alerts: readonly Alert[], env: Env, ctx: WaitUntil | undefined): void {
  if (alerts.length === 0) return;
  for (const alert of alerts) {
    logLine(METRIC_NAMES.alertRaised, 'error', {
      ruleId: alert.ruleId,
      metric: alert.metric,
      observed: alert.observed,
      threshold: alert.threshold,
      windowMs: alert.windowMs,
    });
  }

  const url = env.ALERT_WEBHOOK_URL;
  if (!url) return;
  const payload = JSON.stringify({
    alerts: alerts.map((alert) => ({
      ruleId: alert.ruleId,
      metric: alert.metric,
      observed: alert.observed,
      threshold: alert.threshold,
      note: alert.note,
    })),
  });
  const send = fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  }).then(
    () => undefined,
    () => undefined,
  );
  if (ctx) ctx.waitUntil(send);
}

export async function recordRequest(
  metrics: RequestMetrics,
  request: Request,
  env: Env,
  ctx: WaitUntil | undefined,
  handler: () => Promise<Response>,
): Promise<Response> {
  const startedAt = metrics.nowMs();
  const label: RouteLabel = routeLabel(new URL(request.url).pathname);

  const finish = (status: number, consentBlocked: boolean): void => {
    const atMs = metrics.nowMs();
    metrics.record({ route: label, status, durationMs: atMs - startedAt, atMs, blockedByConsent: consentBlocked });
    const name = status >= 500 ? METRIC_NAMES.requestFailed : status === 401 ? METRIC_NAMES.signInFailed : METRIC_NAMES.request;
    logLine(name, status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info', {
      route: label,
      status,
      durationMs: atMs - startedAt,
    });
    if (consentBlocked) {
      logLine(METRIC_NAMES.consentBlocked, 'info', { route: label, status });
    }
    sendAlerts(metrics.alertsNow(atMs), env, ctx);
  };

  try {
    const response = await handler();
    finish(response.status, await blockedByConsent(response));
    return response;
  } catch (cause) {
    finish(500, false);
    throw cause;
  }
}
