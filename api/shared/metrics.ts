import { createMonitorEvent, type Monitor, type MonitorEvent } from './monitoring';

// Fixed metric names. Every alert rule and dashboard reads these names only.
export const METRIC_NAMES = [
  'http.requests',
  'http.errors',
  'http.latency',
  'auth.failed_sign_in',
  'consent.blocked',
  'rate_limit.blocked',
] as const;

export type MetricName = (typeof METRIC_NAMES)[number];

type LabelValue = string | number | boolean;

// Label keys each metric may carry. Nothing here identifies a person: no user
// id, learner id, email, name, token or IP address is allowed.
const ALLOWED_LABELS: Readonly<Record<MetricName, readonly string[]>> = {
  'http.requests': ['method', 'route', 'status'],
  'http.errors': ['method', 'route', 'status'],
  'http.latency': ['route', 'ms'],
  'auth.failed_sign_in': ['route', 'status'],
  'consent.blocked': ['reason', 'route'],
  'rate_limit.blocked': ['bucket', 'keyType', 'route'],
};

const SAFE_TEXT = /^[A-Za-z0-9_.:*-]{1,64}$/;

const TEXT_LABELS = new Set(['method', 'route', 'reason', 'bucket', 'keyType']);

// Drops unknown keys and unsafe values so personal data can never reach a
// metric label, even if a caller passes it by mistake.
export function sanitizeLabels(
  metric: MetricName,
  labels: Readonly<Record<string, unknown>>,
): Record<string, LabelValue> {
  const clean: Record<string, LabelValue> = {};
  for (const key of ALLOWED_LABELS[metric]) {
    const value = labels[key];
    if (value === undefined) continue;
    if (TEXT_LABELS.has(key)) {
      if (typeof value === 'string' && SAFE_TEXT.test(value)) clean[key] = value;
      continue;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = value;
      continue;
    }
    if (typeof value === 'boolean') clean[key] = value;
  }
  return clean;
}

export function createMetricEvent(
  metric: MetricName,
  labels: Readonly<Record<string, unknown>> = {},
  at: Date = new Date(),
): MonitorEvent {
  const level = metric === 'http.errors' ? 'error' : metric === 'rate_limit.blocked' ? 'warn' : 'info';
  return createMonitorEvent(metric, level, sanitizeLabels(metric, labels), at);
}

// Records one metric event. A broken monitor never breaks the request.
export function recordMetric(
  monitor: Monitor,
  metric: MetricName,
  labels: Readonly<Record<string, unknown>> = {},
  at: Date = new Date(),
): void {
  try {
    monitor.record(createMetricEvent(metric, labels, at));
  } catch {
    // Monitoring must never change a reply to the client.
  }
}

export function isMetricName(name: string): name is MetricName {
  return (METRIC_NAMES as readonly string[]).includes(name);
}

export function metricEvents(
  events: readonly MonitorEvent[],
  nowMs: number,
  windowMs: number,
): MonitorEvent[] {
  const from = nowMs - windowMs;
  return events.filter((event) => isMetricName(event.name) && Date.parse(event.at) >= from);
}

// Counts per metric in the given window. This is the plain dashboard view.
export function summariseMetrics(
  events: readonly MonitorEvent[],
  nowMs: number,
  windowMs: number,
): Record<MetricName, number> {
  const counts = Object.fromEntries(METRIC_NAMES.map((name) => [name, 0])) as Record<MetricName, number>;
  for (const event of metricEvents(events, nowMs, windowMs)) {
    const name = event.name as MetricName;
    counts[name] += 1;
  }
  return counts;
}
