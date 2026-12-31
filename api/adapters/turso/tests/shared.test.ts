import test from 'node:test';
import assert from 'node:assert/strict';
import { AuditLog } from '../../../shared/audit';
import { TursoSharedStore } from '../shared';
import { FakeSqlClient, executeCount, queryRows } from './fakeSqlClient';

test('audit insert keeps only audit fields and passes them as parameters', async () => {
  const client = new FakeSqlClient().onExecute(/^INSERT INTO audit_log/, () => executeCount(1));
  const store = new TursoSharedStore(client);
  const log = new AuditLog(store);
  const input = {
    actor: 'admin-sample',
    action: 'consent.granted',
    target: 'learner-sample',
    at: '2026-12-31T10:00:00.000Z',
    answer: 'sample-answer-text',
    response: 'sample-learner-response',
    displayName: 'Sample Learner Text',
    age: 11,
  } as Record<string, unknown>;

  const record = await log.write(input);

  assert.equal(client.calls.length, 1);
  const call = client.calls[0];
  assert.ok(call);
  assert.equal(call.kind, 'execute');
  assert.equal(
    call.sql,
    'INSERT INTO audit_log (id, actor, action, target, at) VALUES (?, ?, ?, ?, ?)',
  );
  assert.deepEqual(call.params, [
    record.id,
    'admin-sample',
    'consent.granted',
    'learner-sample',
    '2026-12-31T10:00:00.000Z',
  ]);
  const combined = [call.sql, ...call.params.map((value) => String(value))].join(' ');
  for (const privateText of ['sample-answer-text', 'sample-learner-response', 'Sample Learner Text']) {
    assert.equal(combined.includes(privateText), false, `private text leaked: ${privateText}`);
  }
  for (const boundValue of ['admin-sample', 'learner-sample', 'consent.granted', '2026-12-31T10:00:00.000Z', record.id]) {
    assert.equal(call.sql.includes(boundValue), false, `value was put into SQL: ${boundValue}`);
  }
});

test('listAudit binds the limit and maps rows newest first', async () => {
  const client = new FakeSqlClient().onQuery(/FROM audit_log/, () =>
    queryRows(
      { id: 'audit-2', actor: 'admin-sample', action: 'flag.set', target: null, at: '2026-12-31T11:00:00.000Z' },
      { id: 'audit-1', actor: null, action: 'system.started', target: 'learner-sample', at: '2026-12-31T10:00:00.000Z' },
    ));
  const store = new TursoSharedStore(client);

  const records = await store.listAudit(1);

  assert.equal(records.length, 2);
  assert.deepEqual(records[0], {
    id: 'audit-2',
    actor: 'admin-sample',
    action: 'flag.set',
    target: null,
    at: '2026-12-31T11:00:00.000Z',
  });
  const call = client.calls[0];
  assert.ok(call);
  assert.equal(
    call.sql,
    'SELECT id, actor, action, target, at FROM audit_log ORDER BY at DESC, id DESC LIMIT ?',
  );
  assert.deepEqual(call.params, [1]);
});

test('flags read, upsert and list use bound parameters', async () => {
  const client = new FakeSqlClient()
    .onExecute(/^INSERT INTO feature_flags/, () => executeCount(1))
    .onQuery(/FROM feature_flags WHERE key = \?/, () =>
      queryRows({ key: 'tutor.enabled', enabled: 1, scope: 'learner-sample' }))
    .onQuery(/FROM feature_flags ORDER BY key ASC/, () =>
      queryRows({ key: 'tutor.enabled', enabled: 0, scope: null }));
  const store = new TursoSharedStore(client);

  await store.putFlag({ key: 'tutor.enabled', enabled: true, scope: 'learner-sample' });
  const flag = await store.getFlag('tutor.enabled');
  const flags = await store.listFlags();

  const insert = client.calls[0];
  assert.ok(insert);
  assert.ok(insert.sql.includes('ON CONFLICT(key) DO UPDATE SET enabled = excluded.enabled'));
  assert.deepEqual(insert.params, ['tutor.enabled', 1, 'learner-sample']);
  assert.equal(insert.sql.includes('tutor.enabled'), false);
  assert.deepEqual(flag, { key: 'tutor.enabled', enabled: true, scope: 'learner-sample' });
  assert.deepEqual(flags, [{ key: 'tutor.enabled', enabled: false, scope: null }]);
  assert.deepEqual(client.calls[1]?.params, ['tutor.enabled']);
});
