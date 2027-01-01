import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ALERT_RULES,
  METRIC_NAMES,
  ROUTE_LABELS,
  evaluateAlerts,
  routeLabel,
  safeFields,
  summariseSamples,
  type RequestSample,
} from '../metrics';

const NOW = Date.parse('2027-01-01T12:00:00.000Z');

function samples(count: number, overrides: Partial<RequestSample> = {}): RequestSample[] {
  return Array.from({ length: count }, (_, index) => ({
    route: 'practice.next',
    status: 200,
    durationMs: 100,
    atMs: NOW - index * 1000,
    ...overrides,
  }));
}

test('metric names are fixed strings that dashboards can rely on', () => {
  assert.deepEqual(METRIC_NAMES, {
    request: 'medhora.request',
    requestFailed: 'medhora.request.failed',
    signInFailed: 'medhora.signin.failed',
    consentBlocked: 'medhora.consent.blocked',
    alertRaised: 'medhora.alert.raised',
  });
  assert.equal(Object.isFrozen(METRIC_NAMES), false);
});

test('route labels come from a fixed list and never echo the request path', () => {
  assert.equal(routeLabel('/api/practice/next'), 'practice.next');
  assert.equal(routeLabel('/api/practice/answer'), 'practice.answer');
  assert.equal(routeLabel('/api/me/curriculum'), 'curriculum');
  assert.equal(routeLabel('/api/guardian/children/abc123/summary'), 'guardian');
  assert.equal(routeLabel('/api/admin/summary'), 'admin');
  assert.equal(routeLabel('/api/health'), 'health');
  // A path with an identifier or an email in it must not become a label.
  assert.equal(routeLabel('/api/me/profiles/child-9f3a'), 'other');
  assert.equal(routeLabel('/api/unknown/synthetic-learner@example.test'), 'other');
  for (const label of ROUTE_LABELS) {
    assert.equal(typeof label, 'string');
  }
});

test('keeps only allowlisted metric fields', () => {
  const fields = safeFields({
    route: 'practice.next',
    status: 500,
    durationMs: 1200,
    outcome: 'error',
    childId: 'sample-child-1',
    email: 'synthetic-learner@example.test',
    answer: '42',
  });
  assert.deepEqual(fields, { route: 'practice.next', status: 500, durationMs: 1200, outcome: 'error' });
});

test('drops a field value that looks like personal data even under an allowed key', () => {
  assert.deepEqual(safeFields({ reason: 'synthetic-learner@example.test' }), {});
  assert.deepEqual(safeFields({ reason: 'child123456' }), {});
  assert.deepEqual(safeFields({ metric: 'error_rate', observed: 0.05 }), { metric: 'error_rate', observed: 0.05 });
});

test('summarises error rate, latency and the two blocked counters', () => {
  const window = [
    ...samples(18),
    { route: 'practice.answer' as const, status: 500, durationMs: 3000, atMs: NOW - 10 },
    { route: 'practice.next' as const, status: 401, durationMs: 40, atMs: NOW - 20, blockedByConsent: true },
  ];
  const summary = summariseSamples(window, { nowMs: NOW });

  assert.equal(summary.requests, 20);
  assert.equal(summary.errors, 1);
  assert.equal(summary.errorRate, 0.05);
  assert.equal(summary.signInFailures, 1);
  assert.equal(summary.consentBlocks, 1);
  // 1 slow request in 20 sits above the 95th percentile, so p95 stays at 100ms.
  assert.equal(summary.latencyP95Ms, 100);
  assert.equal(summary.latencyMeanMs, 242);
  assert.equal(summary.byRoute['practice.next']?.requests, 19);
  assert.equal(summary.byRoute['practice.answer']?.errors, 1);
});

test('the 95th percentile moves once more than a twentieth of requests are slow', () => {
  const slow = [
    ...samples(18, { durationMs: 50 }),
    { route: 'practice.next' as const, status: 200, durationMs: 2500, atMs: NOW - 1 },
    { route: 'practice.next' as const, status: 200, durationMs: 2600, atMs: NOW - 2 },
  ];
  assert.equal(summariseSamples(slow, { nowMs: NOW }).latencyP95Ms, 2500);
});

test('leaves health checks out of the summary unless asked', () => {
  const window = [...samples(5), ...samples(100, { route: 'health', durationMs: 5 })];
  assert.equal(summariseSamples(window, { nowMs: NOW }).requests, 5);
  assert.equal(summariseSamples(window, { nowMs: NOW, includeHealth: true }).requests, 105);
});

test('counts only samples inside the window', () => {
  const window = [
    ...samples(3),
    { route: 'practice.next' as const, status: 500, durationMs: 900, atMs: NOW - 60 * 60_000 },
  ];
  const summary = summariseSamples(window, { nowMs: NOW, windowMs: 5 * 60_000 });
  assert.equal(summary.requests, 3);
  assert.equal(summary.errors, 0);
  assert.equal(summary.errorRate, 0);
});

test('an empty window reports zeroes rather than throwing', () => {
  const summary = summariseSamples([], { nowMs: NOW });
  assert.deepEqual(summary, {
    windowMs: 5 * 60_000,
    requests: 0,
    errors: 0,
    errorRate: 0,
    latencyMeanMs: 0,
    latencyP95Ms: 0,
    signInFailures: 0,
    consentBlocks: 0,
    byRoute: {},
  });
});

test('the proposed thresholds are the numbers written in the monitoring doc', () => {
  assert.deepEqual(DEFAULT_ALERT_RULES.map((rule) => [rule.id, rule.metric, rule.threshold, rule.minRequests]), [
    ['error-rate-high', 'error_rate', 0.05, 20],
    ['latency-p95-slow', 'latency_p95_ms', 2000, 20],
    ['signin-failures-spike', 'signin_failures', 10, 0],
    ['consent-blocks-spike', 'consent_blocks', 10, 0],
  ]);
});

test('an alert fires at the threshold and stays quiet just below it', () => {
  const atThreshold = summariseSamples([...samples(19), { route: 'practice.next', status: 500, durationMs: 100, atMs: NOW }], { nowMs: NOW });
  const below = summariseSamples(samples(20), { nowMs: NOW });

  const raised = evaluateAlerts(atThreshold);
  assert.equal(raised.length, 1);
  assert.equal(raised[0]?.ruleId, 'error-rate-high');
  assert.equal(raised[0]?.observed, 0.05);
  assert.equal(raised[0]?.threshold, 0.05);
  assert.deepEqual(evaluateAlerts(below), []);
});

test('a rule that needs a minimum sample count waits for it', () => {
  const oneError = summariseSamples([{ route: 'practice.next', status: 500, durationMs: 100, atMs: NOW }], { nowMs: NOW });
  assert.equal(oneError.errorRate, 1);
  assert.deepEqual(evaluateAlerts(oneError), []);
});

test('failed sign-ins and consent blocks alert on their own counts', () => {
  const window = [
    ...samples(10, { status: 401 }),
    ...samples(10, { route: 'practice.answer', blockedByConsent: true, status: 403 }),
  ];
  const raised = evaluateAlerts(summariseSamples(window, { nowMs: NOW }));
  assert.deepEqual(raised.map((alert) => alert.ruleId).sort(), ['consent-blocks-spike', 'signin-failures-spike']);
  assert.equal(raised.every((alert) => alert.windowMs === 5 * 60_000), true);
});

test('an alert carries counts only, never a label with a person in it', () => {
  const window = [...samples(9, { status: 401 }), ...samples(1, { status: 401, route: 'guardian' })];
  const raised = evaluateAlerts(summariseSamples(window, { nowMs: NOW }));
  const text = JSON.stringify(raised);
  for (const banned of ['@', 'uid', 'childId', 'email', 'name', 'answer']) {
    assert.equal(text.includes(banned), false);
  }
});
