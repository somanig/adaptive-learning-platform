import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FLAGS, effectiveFlags, isFlagEnabled, setFlag } from '../flags';
import { MemorySharedStore } from '../memory';
import { AppError } from '../errors';

test('every default flag is off', () => {
  for (const key of Object.keys(DEFAULT_FLAGS)) {
    assert.equal(DEFAULT_FLAGS[key], false);
  }
});

test('flags are off when nothing is stored', async () => {
  const store = new MemorySharedStore();
  assert.equal(await isFlagEnabled(store, 'tutor.enabled'), false);
  assert.equal(await isFlagEnabled(store, 'tutor.hints'), false);
});

test('a stored flag turns on and off', async () => {
  const store = new MemorySharedStore();
  await setFlag(store, 'tutor.enabled', true);
  assert.equal(await isFlagEnabled(store, 'tutor.enabled'), true);
  await setFlag(store, 'tutor.enabled', false);
  assert.equal(await isFlagEnabled(store, 'tutor.enabled'), false);
});

test('refuses an unknown flag or bad value', async () => {
  const store = new MemorySharedStore();
  await assert.rejects(() => setFlag(store, 'made.up', true), AppError);
  await assert.rejects(() => setFlag(store, 'tutor.enabled', 'yes'), AppError);
});

test('effective flags combine defaults with stored records', async () => {
  const store = new MemorySharedStore();
  await setFlag(store, 'tutor.hints', true, 'pilot');
  const flags = await effectiveFlags(store);
  assert.deepEqual(flags, {
    'tutor.enabled': false,
    'tutor.hints': true,
    'tutor.explanations': false,
    'worker.routes': false,
    'student.screens': false,
    'reviewer.screens': false,
    'admin.screens': false,
    'generator.enabled': false,
    'retention.apply': false,
  });
});

test('changing a returned record does not change the store', async () => {
  const store = new MemorySharedStore();
  await setFlag(store, 'tutor.enabled', true);
  const stored = await store.getFlag('tutor.enabled');
  assert.ok(stored);
  stored.enabled = false;
  assert.equal(await isFlagEnabled(store, 'tutor.enabled'), true);
});
