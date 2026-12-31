import assert from 'node:assert/strict';
import test from 'node:test';
import { MemorySharedStore } from '../memory';
import { DEFAULT_FLAGS, isFlagEnabled, readFlag, setFlag } from '../flags';
import { AppError } from '../errors';

test('new module flags are off by default', () => {
  for (const key of Object.keys(DEFAULT_FLAGS)) {
    assert.equal(DEFAULT_FLAGS[key], false);
  }
});

test('a flag can be on for admins only', async () => {
  const store = new MemorySharedStore();
  await setFlag(store, 'worker.routes', true, 'admin');
  assert.equal(await isFlagEnabled(store, 'worker.routes', 'admin'), true);
  assert.equal(await isFlagEnabled(store, 'worker.routes', 'student'), false);
  assert.equal(await isFlagEnabled(store, 'worker.routes'), false);
});

test('turning a flag off stops it at once', async () => {
  const store = new MemorySharedStore();
  await setFlag(store, 'student.screens', true);
  assert.equal(await isFlagEnabled(store, 'student.screens'), true);
  await setFlag(store, 'student.screens', false);
  assert.equal(await isFlagEnabled(store, 'student.screens'), false);
});

test('reading a flag writes an audit line', async () => {
  const store = new MemorySharedStore();
  await isFlagEnabled(store, 'tutor.enabled', 'student');
  const audit = await store.listAudit();
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, 'flag.read');
  assert.equal(audit[0].target, 'tutor.enabled');
});

test('missing or unreadable flags fail closed', async () => {
  const store = new MemorySharedStore();
  const broken = {
    async getFlag() { throw new Error('unreadable'); },
    async putFlag() {},
    async listFlags() { return []; },
    async appendAudit() {},
    async listAudit() { return []; },
  } as unknown as MemorySharedStore;
  assert.equal(await isFlagEnabled(broken, 'tutor.enabled'), false);
  assert.equal(await isFlagEnabled(store, 'does.not.exist'), false);
});

test('unknown flag names are refused', async () => {
  const store = new MemorySharedStore();
  await assert.rejects(() => setFlag(store, 'made.up', true), AppError);
  await assert.rejects(() => readFlag(store, 'made.up'), AppError);
});

test('readFlag audits and returns the same value', async () => {
  const store = new MemorySharedStore();
  await setFlag(store, 'admin.screens', true);
  assert.equal(await readFlag(store, 'admin.screens', 'admin'), true);
  assert.ok((await store.listAudit()).some((entry) => entry.action === 'flag.read'));
});
