import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryMonitor, type MonitorEvent } from '../monitoring';
import {
  METRIC_NAMES,
  createMetricEvent,
  recordMetric,
  sanitizeLabels,
  summariseMetrics,
} from '../metrics';
import { assertSameShape, loadEventSample } from './sampleShape';

const AT = new Date('2026-01-06T09:00:00.000Z');

test('metric names are fixed and match the contract list', () => {
  assert.deepEqual([...METRIC_NAMES], [
    'http.requests',
    'http.errors',
    'http.latency',
    'auth.failed_sign_in',
    'consent.blocked',
    'rate_limit.blocked',
  ]);
});

test('each metric event matches its sample file shape', () => {
  const samples: Array<[Parameters<typeof createMetricEvent>[0], Record<string, unknown>]> = [
    ['http.requests', { method: 'GET', route: 'identity.me', status: 200 }],
    ['http.errors', { method: 'POST', route: 'practice.sessions.create', status: 500 }],
    ['http.latency', { route: 'identity.me', ms: 120 }],
    ['auth.failed_sign_in', { route: 'identity.me', status: 401 }],
    ['consent.blocked', { reason: 'consent_required', route: 'practice.sessions.create' }],
    ['rate_limit.blocked', { bucket: 'write', keyType: 'user', route: 'practice.sessions.create' }],
  ];
  for (const [name, labels] of samples) {
    assertSameShape(createMetricEvent(name, labels, AT), loadEventSample(name));
  }
});

test('personal data is dropped from metric labels', () => {
  const clean = sanitizeLabels('http.requests', {
    method: 'GET',
    route: 'identity.me',
    status: 200,
    userId: 'student-a',
    learnerId: 'student-a',
    email: 'sample@example.test',
    name: 'Sample Learner A',
    ip: '203.0.113.9',
    token: 'header.payload.signature',
  });
  assert.deepEqual(clean, { method: 'GET', route: 'identity.me', status: 200 });
});

test('unsafe text values are dropped from labels', () => {
  const event = createMetricEvent('http.errors', {
    method: 'POST',
    route: 'practice.sessions.create',
    status: 500,
    reason: 'bad',
  }, AT);
  assert.equal(Object.prototype.hasOwnProperty.call(event.fields, 'reason'), false);
  const badRoute = createMetricEvent('http.latency', {
    route: 'student-a / practice / secret token',
    ms: 10,
  }, AT);
  assert.equal(Object.prototype.hasOwnProperty.call(badRoute.fields, 'route'), false);
});

test('html requests and errors carry the level the contract states', () => {
  assert.equal(createMetricEvent('http.requests', { method: 'GET', route: 'health.get', status: 200 }, AT).level, 'info');
  assert.equal(createMetricEvent('http.errors', { method: 'GET', route: 'health.get', status: 500 }, AT).level, 'error');
  assert.equal(
    createMetricEvent('rate_limit.blocked', { bucket: 'write', keyType: 'ip', route: 'health.get' }, AT).level,
    'warn',
  );
});

test('recordMetric writes to the monitor and swallows a broken monitor', () => {
  const monitor = new MemoryMonitor();
  recordMetric(monitor, 'consent.blocked', { reason: 'consent_required', route: 'practice.sessions.create' }, AT);
  assert.equal(monitor.count('consent.blocked'), 1);
  const broken = new MemoryMonitor();
  broken.record = () => {
    throw new Error('monitor offline');
  };
  assert.doesNotThrow(() => recordMetric(broken, 'auth.failed_sign_in', { route: 'identity.me', status: 401 }, AT));
});

test('dashboard summary counts only events inside the window', () => {
  const nowMs = AT.getTime() + 60_000;
  const events: MonitorEvent[] = [
    createMetricEvent('http.requests', { method: 'GET', route: 'identity.me', status: 200 }, AT),
    createMetricEvent('http.errors', { method: 'GET', route: 'identity.me', status: 500 }, AT),
    createMetricEvent('consent.blocked', { reason: 'consent_required', route: 'practice.sessions.create' }, AT),
    createMetricEvent(
      'http.requests',
      { method: 'GET', route: 'identity.me', status: 200 },
      new Date(nowMs - 120_000),
    ),
  ];
  const counts = summariseMetrics(events, nowMs, 60_000);
  assert.equal(counts['http.requests'], 1);
  assert.equal(counts['http.errors'], 1);
  assert.equal(counts['consent.blocked'], 1);
  assert.equal(counts['http.latency'], 0);
});
