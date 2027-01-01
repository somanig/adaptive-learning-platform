import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MemoryMonitor,
  createMonitorEvent,
  noopMonitor,
  recordError,
  recordRateLimitBlocked,
} from '../monitoring';

test('creates an event with sorted fields and a time', () => {
  const event = createMonitorEvent('practice.saved', 'info', { b: 2, a: 'one' });
  assert.equal(event.name, 'practice.saved');
  assert.equal(event.level, 'info');
  assert.deepEqual(Object.keys(event.fields), ['a', 'b']);
  assert.ok(!Number.isNaN(Date.parse(event.at)));
});

test('memory monitor keeps events and counts them', () => {
  const monitor = new MemoryMonitor();
  monitor.record(createMonitorEvent('a'));
  monitor.record(createMonitorEvent('a', 'warn'));
  monitor.record(createMonitorEvent('b'));
  assert.equal(monitor.events.length, 3);
  assert.equal(monitor.count('a'), 2);
});

test('error hook picks level from status', () => {
  const monitor = new MemoryMonitor();
  recordError(monitor, 'request.failed', 400);
  recordError(monitor, 'request.failed', 503);
  assert.deepEqual(monitor.events.map((e) => e.level), ['warn', 'error']);
});

test('noop monitor accepts events', () => {
  assert.doesNotThrow(() => noopMonitor.record(createMonitorEvent('x')));
});

test('rate limit block writes a warn event with route, bucket and key type only', () => {
  const monitor = new MemoryMonitor();
  recordRateLimitBlocked(monitor, 'report.create', 'report', 'ip');
  assert.equal(monitor.count('rate_limit.blocked'), 1);
  const event = monitor.events[0];
  assert.ok(event);
  assert.equal(event.level, 'warn');
  assert.deepEqual(event.fields, { bucket: 'report', keyType: 'ip', route: 'report.create' });
});

test('rate limit block swallows a monitor failure', () => {
  const broken: MemoryMonitor = new MemoryMonitor();
  broken.record = () => {
    throw new Error('monitor offline');
  };
  assert.doesNotThrow(() => recordRateLimitBlocked(broken, 'identity.me', 'read', 'user'));
});
