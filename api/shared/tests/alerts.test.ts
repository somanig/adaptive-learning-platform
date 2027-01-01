import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryMonitor, type MonitorEvent } from '../monitoring';
import { createMetricEvent, type MetricName } from '../metrics';
import { ALERT_EVENT_NAME, ALERT_RULES, evaluateAlerts, raiseAlerts } from '../alerts';

const NOW_MS = Date.parse('2026-01-06T09:05:00.000Z');
const AT = new Date(NOW_MS - 30_000);

function event(metric: MetricName, labels: Record<string, unknown> = {}, at: Date = AT): MonitorEvent {
  return createMetricEvent(metric, labels, at);
}

function requests(count: number, errors: number, at: Date = AT): MonitorEvent[] {
  const list: MonitorEvent[] = [];
  for (let index = 0; index < count; index += 1) {
    list.push(event('http.requests', { method: 'GET', route: 'identity.me', status: 200 }, at));
  }
  for (let index = 0; index < errors; index += 1) {
    list.push(event('http.errors', { method: 'GET', route: 'identity.me', status: 500 }, at));
  }
  return list;
}

test('alert rules have fixed ids, thresholds and the ops-log target', () => {
  const summary = ALERT_RULES.map((rule) => ({
    id: rule.id,
    metric: rule.metric,
    kind: rule.kind,
    threshold: rule.threshold,
    windowMs: rule.windowMs,
    target: rule.target,
  }));
  assert.deepEqual(summary, [
    { id: 'error_rate_high', metric: 'http.errors', kind: 'error_rate', threshold: 0.05, windowMs: 300_000, target: 'ops-log' },
    { id: 'latency_p95_high', metric: 'http.latency', kind: 'latency_p95', threshold: 2_000, windowMs: 300_000, target: 'ops-log' },
    { id: 'failed_sign_ins_high', metric: 'auth.failed_sign_in', kind: 'count', threshold: 20, windowMs: 300_000, target: 'ops-log' },
    { id: 'consent_blocked_high', metric: 'consent.blocked', kind: 'count', threshold: 10, windowMs: 300_000, target: 'ops-log' },
    { id: 'rate_limit_blocked_high', metric: 'rate_limit.blocked', kind: 'count', threshold: 50, windowMs: 60_000, target: 'ops-log' },
  ]);
});

test('error rate alert does not fire below threshold and fires at 5 percent', () => {
  const below = evaluateAlerts(requests(100, 4), NOW_MS);
  assert.equal(below.some((alert) => alert.ruleId === 'error_rate_high'), false);
  const atThreshold = evaluateAlerts(requests(20, 1), NOW_MS);
  const alert = atThreshold.find((item) => item.ruleId === 'error_rate_high');
  assert.ok(alert);
  assert.equal(alert.observed, 0.05);
  assert.equal(alert.threshold, 0.05);
  assert.equal(alert.target, 'ops-log');
});

test('error rate alert waits for the minimum number of requests', () => {
  const alerts = evaluateAlerts(requests(19, 5), NOW_MS);
  assert.equal(alerts.some((alert) => alert.ruleId === 'error_rate_high'), false);
});

test('latency alert fires when p95 reaches 2000 ms', () => {
  const fast = Array.from({ length: 19 }, () => event('http.latency', { route: 'identity.me', ms: 100 }));
  const oneSlow = [...fast, event('http.latency', { route: 'identity.me', ms: 2_000 })];
  assert.equal(evaluateAlerts(oneSlow, NOW_MS).some((alert) => alert.ruleId === 'latency_p95_high'), false);
  const twoSlow = [...fast, event('http.latency', { route: 'identity.me', ms: 2_000 }), event('http.latency', { route: 'identity.me', ms: 2_500 })];
  const alert = evaluateAlerts(twoSlow, NOW_MS).find((item) => item.ruleId === 'latency_p95_high');
  assert.ok(alert);
  assert.equal(alert.observed, 2_000);
  assert.equal(alert.threshold, 2_000);
});

test('failed sign-in alert fires at 20 events and not at 19', () => {
  const make = (count: number) =>
    Array.from({ length: count }, () => event('auth.failed_sign_in', { route: 'identity.me', status: 401 }));
  assert.equal(evaluateAlerts(make(19), NOW_MS).some((alert) => alert.ruleId === 'failed_sign_ins_high'), false);
  const alert = evaluateAlerts(make(20), NOW_MS).find((item) => item.ruleId === 'failed_sign_ins_high');
  assert.ok(alert);
  assert.equal(alert.observed, 20);
  assert.equal(alert.threshold, 20);
});

test('blocked consent alert fires at 10 events and not at 9', () => {
  const make = (count: number) =>
    Array.from({ length: count }, () =>
      event('consent.blocked', { reason: 'consent_required', route: 'practice.sessions.create' }),
    );
  assert.equal(evaluateAlerts(make(9), NOW_MS).some((alert) => alert.ruleId === 'consent_blocked_high'), false);
  const alert = evaluateAlerts(make(10), NOW_MS).find((item) => item.ruleId === 'consent_blocked_high');
  assert.ok(alert);
  assert.equal(alert.observed, 10);
  assert.equal(alert.threshold, 10);
});

test('rate limit alert fires at 50 in one minute and ignores older events', () => {
  const make = (count: number, at: Date) =>
    Array.from({ length: count }, () =>
      event('rate_limit.blocked', { bucket: 'write', keyType: 'user', route: 'practice.sessions.create' }, at),
    );
  const old = new Date(NOW_MS - 90_000);
  assert.equal(
    evaluateAlerts(make(50, old), NOW_MS).some((alert) => alert.ruleId === 'rate_limit_blocked_high'),
    false,
  );
  const alert = evaluateAlerts(make(50, AT), NOW_MS).find((item) => item.ruleId === 'rate_limit_blocked_high');
  assert.ok(alert);
  assert.equal(alert.observed, 50);
  assert.equal(alert.target, 'ops-log');
});

test('raiseAlerts writes alert.raised events with no personal data', () => {
  const monitor = new MemoryMonitor();
  const alerts = evaluateAlerts(requests(20, 1), NOW_MS);
  raiseAlerts(monitor, alerts);
  assert.equal(monitor.count(ALERT_EVENT_NAME), 1);
  const raised = monitor.events[0];
  assert.ok(raised);
  assert.equal(raised.level, 'error');
  assert.deepEqual(Object.keys(raised.fields).sort(), [
    'metric',
    'observed',
    'ruleId',
    'target',
    'threshold',
    'windowMs',
  ]);
  const text = JSON.stringify(raised);
  for (const personal of ['student-a', 'guardian-a', 'admin-a', 'sample@example.test', '203.0.113']) {
    assert.equal(text.includes(personal), false);
  }
});

test('a broken monitor never stops alert raising', () => {
  const broken = new MemoryMonitor();
  broken.record = () => {
    throw new Error('monitor offline');
  };
  const alerts = evaluateAlerts(requests(20, 1), NOW_MS);
  assert.doesNotThrow(() => raiseAlerts(broken, alerts));
});
