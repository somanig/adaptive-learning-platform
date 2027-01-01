import { createMonitorEvent, type Monitor, type MonitorEvent } from './monitoring';
import type { MetricName } from './metrics';

export type AlertKind = 'count' | 'error_rate' | 'latency_p95';
export type AlertSeverity = 'warn' | 'critical';

export interface AlertRule {
  id: string;
  metric: MetricName;
  kind: AlertKind;
  threshold: number;
  windowMs: number;
  minEvents: number;
  severity: AlertSeverity;
  target: string;
  meaning: string;
}

export interface Alert {
  ruleId: string;
  metric: MetricName;
  kind: AlertKind;
  severity: AlertSeverity;
  target: string;
  observed: number;
  threshold: number;
  windowMs: number;
  at: string;
}

// Fixed alert rules. The thresholds and targets need Gopal's approval and are
// written down in docs/MONITORING.md.
export const ALERT_RULES: readonly AlertRule[] = [
  {
    id: 'error_rate_high',
    metric: 'http.errors',
    kind: 'error_rate',
    threshold: 0.05,
    windowMs: 5 * 60_000,
    minEvents: 20,
    severity: 'critical',
    target: 'ops-log',
    meaning: '5% or more of at least 20 requests failed with 5xx in 5 minutes',
  },
  {
    id: 'latency_p95_high',
    metric: 'http.latency',
    kind: 'latency_p95',
    threshold: 2_000,
    windowMs: 5 * 60_000,
    minEvents: 20,
    severity: 'warn',
    target: 'ops-log',
    meaning: '95th percentile latency is 2000 ms or more over 5 minutes',
  },
  {
    id: 'failed_sign_ins_high',
    metric: 'auth.failed_sign_in',
    kind: 'count',
    threshold: 20,
    windowMs: 5 * 60_000,
    minEvents: 20,
    severity: 'warn',
    target: 'ops-log',
    meaning: '20 or more failed sign-ins in 5 minutes',
  },
  {
    id: 'consent_blocked_high',
    metric: 'consent.blocked',
    kind: 'count',
    threshold: 10,
    windowMs: 5 * 60_000,
    minEvents: 10,
    severity: 'warn',
    target: 'ops-log',
    meaning: '10 or more requests blocked by missing consent in 5 minutes',
  },
  {
    id: 'rate_limit_blocked_high',
    metric: 'rate_limit.blocked',
    kind: 'count',
    threshold: 50,
    windowMs: 60_000,
    minEvents: 50,
    severity: 'warn',
    target: 'ops-log',
    meaning: '50 or more requests blocked by a rate limit in 1 minute',
  },
];

function inWindow(events: readonly MonitorEvent[], metric: MetricName, nowMs: number, windowMs: number): MonitorEvent[] {
  const from = nowMs - windowMs;
  return events.filter((event) => {
    if (event.name !== metric) return false;
    const at = Date.parse(event.at);
    return !Number.isNaN(at) && at >= from && at <= nowMs;
  });
}

function percentile95(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1);
  return sorted[index] ?? 0;
}

// Returns one alert for every rule whose threshold is reached. Pure: it reads
// the event list and does not write anything.
export function evaluateAlerts(
  events: readonly MonitorEvent[],
  nowMs: number,
  rules: readonly AlertRule[] = ALERT_RULES,
): Alert[] {
  const alerts: Alert[] = [];
  for (const rule of rules) {
    const current = inWindow(events, rule.metric, nowMs, rule.windowMs);
    let observed: number | null = null;
    if (rule.kind === 'count') {
      observed = current.length >= rule.threshold ? current.length : null;
    } else if (rule.kind === 'error_rate') {
      const requests = inWindow(events, 'http.requests', nowMs, rule.windowMs).length;
      if (requests >= rule.minEvents && current.length / requests >= rule.threshold) {
        observed = current.length / requests;
      }
    } else {
      const values = current
        .map((event) => event.fields.ms)
        .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
      if (values.length >= rule.minEvents) {
        const p95 = percentile95(values);
        if (p95 >= rule.threshold) observed = p95;
      }
    }
    if (observed !== null) {
      alerts.push({
        ruleId: rule.id,
        metric: rule.metric,
        kind: rule.kind,
        severity: rule.severity,
        target: rule.target,
        observed: Math.round(observed * 1000) / 1000,
        threshold: rule.threshold,
        windowMs: rule.windowMs,
        at: new Date(nowMs).toISOString(),
      });
    }
  }
  return alerts;
}

export const ALERT_EVENT_NAME = 'alert.raised';

// Writes one alert.raised event per fired rule. Labels are rule facts only:
// no user id, IP address, learner id or request content.
export function raiseAlerts(
  monitor: Monitor,
  alerts: readonly Alert[],
): void {
  for (const alert of alerts) {
    try {
      monitor.record(
        createMonitorEvent(ALERT_EVENT_NAME, alert.severity === 'critical' ? 'error' : 'warn', {
          metric: alert.metric,
          observed: alert.observed,
          ruleId: alert.ruleId,
          target: alert.target,
          threshold: alert.threshold,
          windowMs: alert.windowMs,
        }, new Date(alert.at)),
      );
    } catch {
      // A broken monitor must never stop alert evaluation.
    }
  }
}
