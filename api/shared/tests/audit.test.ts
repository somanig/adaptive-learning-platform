import test from 'node:test';
import assert from 'node:assert/strict';
import { AuditLog, toAuditEvent } from '../audit';
import { MemorySharedStore } from '../memory';
import { AppError } from '../errors';

test('keeps only actor, action, target and time', () => {
  const input = {
    actor: 'admin-1',
    action: 'consent.granted',
    target: 'learner-9',
    at: '2026-12-31T10:00:00.000Z',
    answer: '42',
    email: 'someone@example.com',
    name: 'Real Name',
    age: 11,
  } as Record<string, unknown>;
  const event = toAuditEvent(input);
  assert.deepEqual(Object.keys(event).sort(), ['action', 'actor', 'at', 'target']);
  assert.deepEqual(event, {
    actor: 'admin-1',
    action: 'consent.granted',
    target: 'learner-9',
    at: '2026-12-31T10:00:00.000Z',
  });
});

test('allows a missing actor and target', () => {
  const event = toAuditEvent({ action: 'system.started' });
  assert.equal(event.actor, null);
  assert.equal(event.target, null);
  assert.ok(!Number.isNaN(Date.parse(event.at)));
});

test('refuses bad actions and empty targets', () => {
  assert.throws(() => toAuditEvent({ action: '' }), AppError);
  assert.throws(() => toAuditEvent({ action: 'Has Spaces' }), AppError);
  assert.throws(() => toAuditEvent({ action: 'ok.action', target: '   ' }), AppError);
});

test('writes and lists newest first with a limit', async () => {
  const store = new MemorySharedStore();
  const log = new AuditLog(store);
  await log.write({ action: 'first.event', actor: 'a' });
  await log.write({ action: 'second.event', actor: 'a' });
  const recent = await log.recent(1);
  assert.equal(recent.length, 1);
  assert.equal(recent[0]?.action, 'second.event');
  assert.ok(recent[0]?.id);
  const all = await log.recent();
  assert.deepEqual(all.map((r) => r.action), ['second.event', 'first.event']);
});
