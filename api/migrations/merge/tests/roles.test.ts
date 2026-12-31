import test from 'node:test';
import assert from 'node:assert/strict';
import { isMergeError } from '../errors';
import { readRoleCounts, runRoleRename } from '../roles';
import { FakeSqlClient } from './fakeSqlClient';

function sampleUsers(): Array<Record<string, string | number>> {
  return [
    { uid: 'u-1', role: 'parent', enabled: 1 },
    { uid: 'u-2', role: 'parent', enabled: 0 },
    { uid: 'u-3', role: 'guardian', enabled: 1 },
    { uid: 'u-4', role: 'student', enabled: 1 },
    { uid: 'u-5', role: 'reviewer', enabled: 1 },
    { uid: 'u-6', role: 'admin', enabled: 1 },
  ];
}

test('dry run changes no role', async () => {
  const client = new FakeSqlClient({ users: sampleUsers() });
  const report = await runRoleRename(client, { apply: false });
  assert.equal(report.apply, false);
  assert.equal(report.parentBefore, 2);
  assert.equal(report.guardianBefore, 1);
  assert.equal(report.renamed, 0);
  assert.equal(client.writes.length, 0);
  assert.equal(client.users.filter((row) => row.role === 'parent').length, 2);
});

test('apply renames parent users to guardian and keeps other roles', async () => {
  const client = new FakeSqlClient({ users: sampleUsers() });
  const report = await runRoleRename(client, { apply: true });
  assert.equal(report.renamed, 2);
  assert.equal(report.parentAfter, 0);
  assert.equal(report.guardianAfter, 3);
  assert.equal(client.users.filter((row) => row.role === 'parent').length, 0);
  assert.equal(client.users.filter((row) => row.role === 'guardian').length, 3);
  assert.deepEqual(client.users.filter((row) => row.role === 'parent'), []);
  const roles = Object.fromEntries(client.users.map((row) => [row.uid, row.role]));
  assert.equal(roles['u-4'], 'student');
  assert.equal(roles['u-5'], 'reviewer');
  assert.equal(roles['u-6'], 'admin');
  assert.equal(roles['u-1'], 'guardian');
  assert.equal(roles['u-2'], 'guardian');
  assert.deepEqual(await readRoleCounts(client), { admin: 1, guardian: 3, reviewer: 1, student: 1 });
});

test('rerun after rename writes nothing', async () => {
  const client = new FakeSqlClient({ users: sampleUsers() });
  await runRoleRename(client, { apply: true });
  const writes = client.writes.length;
  const report = await runRoleRename(client, { apply: true });
  assert.equal(report.parentBefore, 0);
  assert.equal(report.renamed, 0);
  assert.equal(client.writes.length, writes);
});

test('unknown role is refused for dry run and apply', async () => {
  const users = [...sampleUsers(), { uid: 'u-7', role: 'teacher', enabled: 1 }];
  for (const apply of [false, true]) {
    const client = new FakeSqlClient({ users });
    await assert.rejects(
      runRoleRename(client, { apply }),
      (error: unknown) => isMergeError(error) && error.code === 'unknown_role',
    );
    assert.equal(client.writes.length, 0);
    assert.equal(client.users.filter((row) => row.role === 'parent').length, 2);
  }
});
