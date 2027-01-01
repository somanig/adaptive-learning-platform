// Fixed metric names, labels and alert rules for MEDHORA monitoring (TASK-047).
// Every label is either an enum value or a number, so a child id, name or email
// has no way into a metric. Dashboards and alerts read the names from here.

export const METRIC_NAMES = {
  request: 'medhora.request',
  requestFailed: 'medhora.request.failed',
  signInFailed: 'medhora.signin.failed',
  consentBlocked: 'medhora.consent.blocked',
  alertRaised: 'medhora.alert.raised',
} as const;

export type MetricName = (typeof METRIC_NAMES)[keyof typeof METRIC_NAMES];

export const ROUTE_LABELS = [
  'health',
  'config',
  'practice.next',
  'practice.answer',
  'profile',
  'summary',
  'curriculum',
  'guardian',
  'admin',
  'other',
] as const;

export type RouteLabel = (typeof ROUTE_LABELS)[number];

const ROUTE_PREFIXES: ReadonlyArray<readonly [string, RouteLabel]> = [
  ['/api/health', 'health'],
  ['/api/config', 'config'],
  ['/api/practice/next', 'practice.next'],
  ['/api/practice/answer', 'practice.answer'],
  ['/api/me/profile', 'profile'],
  ['/api/me/summary', 'summary'],
  ['/api/me/curriculum', 'curriculum'],
  ['/api/guardian/', 'guardian'],
  ['/api/admin/', 'admin'],
];

// Maps a request path to a fixed label. An unknown path becomes 'other' rather
// than being copied, because a path can carry an id.
export function routeLabel(pathname: string): RouteLabel {
  for (const [prefix, label] of ROUTE_PREFIXES) {
    if (pathname === prefix) return label;
    // A prefix only matches on a path boundary, so '/api/me/profiles/x' is not
    // counted as '/api/me/profile'.
    if (prefix.endsWith('/') && pathname.startsWith(prefix)) return label;
    if (pathname.startsWith(`${prefix}/`)) return label;
  }
  return 'other';
}

const ALLOWED_FIELDS = [
  'route',
  'status',
  'durationMs',
  'outcome',
  'reason',
  'ruleId',
  'metric',
  'observed',
  'threshold',
  'windowMs',
] as const;

export type MetricFields = Record<string, string | number | boolean>;

const SAFE_TEXT = /^[a-z0-9][a-z0-9._-]{0,31}$/i;
const LONG_DIGITS = /\d{6,}/;

// Keeps an allowlisted key only, and refuses a text value that could be personal
// data: an email, a long digit run (an id, phone or date of birth), or anything
// outside a short lowercase token.
export function safeFields(fields: Record<string, unknown>): MetricFields {
  const clean: MetricFields = {};
  for (const key of ALLOWED_FIELDS) {
    const value = fields[key];
    if (value === undefined) continue;
    if (typeof value === 'number') {
      if (Number.isFinite(value)) clean[key] = value;
      continue;
    }
    if (typeof value === 'boolean') {
      clean[key] = value;
      continue;
    }
    if (typeof value === 'string' && SAFE_TEXT.test(value) && !value.includes('@') && !LONG_DIGITS.test(value)) {
      clean[key] = value;
    }
  }
  return clean;
}

export type RequestSample = {
  route: RouteLabel;
  status: number;
  durationMs: number;
  atMs: number;
  blockedByConsent?: boolean;
};

export type RouteTally = { requests: number; errors: number };

export type MetricsSummary = {
  windowMs: number;
  requests: number;
  errors: number;
  errorRate: number;
  latencyMeanMs: number;
  latencyP95Ms: number;
  signInFailures: number;
  consentBlocks: number;
  byRoute: Record<string, RouteTally>;
};

export type SummaryOptions = {
  nowMs: number;
  windowMs?: number;
  includeHealth?: boolean;
};

export const DEFAULT_WINDOW_MS = 5 * 60_000;

function percentile(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index]!;
}

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function summariseSamples(
  samples: readonly RequestSample[],
  options: SummaryOptions,
): MetricsSummary {
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const from = options.nowMs - windowMs;
  const inWindow = samples.filter((sample) =>
    sample.atMs >= from
    && sample.atMs <= options.nowMs
    && ((options.includeHealth ?? false) || sample.route !== 'health'));

  const byRoute: Record<string, RouteTally> = {};
  const durations: number[] = [];
  let errors = 0;
  let signInFailures = 0;
  let consentBlocks = 0;

  for (const sample of inWindow) {
    const tally = byRoute[sample.route] ?? { requests: 0, errors: 0 };
    tally.requests += 1;
    durations.push(sample.durationMs);
    if (sample.status >= 500) {
      tally.errors += 1;
      errors += 1;
    }
    if (sample.status === 401) signInFailures += 1;
    if (sample.blockedByConsent === true) consentBlocks += 1;
    byRoute[sample.route] = tally;
  }

  const sorted = [...durations].sort((left, right) => left - right);
  const total = inWindow.length;
  const mean = sorted.length === 0 ? 0 : sorted.reduce((sum, value) => sum + value, 0) / sorted.length;

  return {
    windowMs,
    requests: total,
    errors,
    errorRate: total === 0 ? 0 : round(errors / total, 4),
    latencyMeanMs: round(mean, 1),
    latencyP95Ms: percentile(sorted, 0.95),
    signInFailures,
    consentBlocks,
    byRoute,
  };
}

export type AlertMetric = 'error_rate' | 'latency_p95_ms' | 'signin_failures' | 'consent_blocks';

export type AlertRule = {
  id: string;
  metric: AlertMetric;
  threshold: number;
  minRequests: number;
  note: string;
};

// Proposed thresholds. Gopal approves or changes them; docs/MONITORING.md lists
// the same numbers in the approval table.
export const DEFAULT_ALERT_RULES: readonly AlertRule[] = [
  { id: 'error-rate-high', metric: 'error_rate', threshold: 0.05, minRequests: 20, note: 'server errors above 5% of requests' },
  { id: 'latency-p95-slow', metric: 'latency_p95_ms', threshold: 2000, minRequests: 20, note: '95th percentile latency above 2 seconds' },
  { id: 'signin-failures-spike', metric: 'signin_failures', threshold: 10, minRequests: 0, note: 'ten failed sign-ins in the window' },
  { id: 'consent-blocks-spike', metric: 'consent_blocks', threshold: 10, minRequests: 0, note: 'ten blocked-by-consent refusals in the window' },
];

export type Alert = {
  ruleId: string;
  metric: AlertMetric;
  observed: number;
  threshold: number;
  windowMs: number;
  note: string;
};

function observedValue(summary: MetricsSummary, metric: AlertMetric): number {
  if (metric === 'error_rate') return summary.errorRate;
  if (metric === 'latency_p95_ms') return summary.latencyP95Ms;
  if (metric === 'signin_failures') return summary.signInFailures;
  return summary.consentBlocks;
}

// A rule fires when the observed value reaches the threshold, so the threshold is
// inclusive. A rule that needs a minimum sample count stays quiet below it, which
// keeps one early error from alerting on a nearly empty window.
export function evaluateAlerts(
  summary: MetricsSummary,
  rules: readonly AlertRule[] = DEFAULT_ALERT_RULES,
): Alert[] {
  const raised: Alert[] = [];
  for (const rule of rules) {
    if (rule.minRequests > 0 && summary.requests < rule.minRequests) continue;
    const observed = observedValue(summary, rule.metric);
    if (observed >= rule.threshold) {
      raised.push({
        ruleId: rule.id,
        metric: rule.metric,
        observed,
        threshold: rule.threshold,
        windowMs: summary.windowMs,
        note: rule.note,
      });
    }
  }
  return raised;
}
