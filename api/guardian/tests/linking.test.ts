import assert from 'node:assert/strict';
import test from 'node:test';
import { getConsentStatus, linkChildByCode, listLinkedChildren } from '../linking';
import { MemoryGuardianStore } from '../memory';
import { CHILD_ID, CHILD_ID_TWO, fixedClock, guardianActor, mutableClock, sampleProfile } from './helpers';

test('the same pending link code is returned until the child links', async () => {
  const store = new MemoryGuardianStore();
  const first = await getConsentStatus(store, CHILD_ID, fixedClock);
  const second = await getConsentStatus(store, CHILD_ID, fixedClock);
  assert.equal(first.linked, false);
  assert.equal(first.linkCode, second.linkCode);
  assert.match(first.linkCode ?? '', /^[A-Z0-9]{6}$/);
  assert.deepEqual(await store.listLinksByLearner(CHILD_ID).then((links) => links.map((l) => l.status)), ['pending']);
});

test('link code is trimmed and case-insensitive and invalid codes are refused', async () => {
  const store = new MemoryGuardianStore();
  const status = await getConsentStatus(store, CHILD_ID, fixedClock);
  const code = status.linkCode ?? '';
  await assert.rejects(() => linkChildByCode(store, guardianActor, 'ZZZZZZ', fixedClock), /Invalid or expired link code/);
  await assert.rejects(() => linkChildByCode(store, guardianActor, '  ', fixedClock), /Link code is required/);
  const result = await linkChildByCode(store, guardianActor, '  ' + code.toLowerCase() + ' ', fixedClock);
  assert.deepEqual(result, { linked: true, learnerId: CHILD_ID });
  // The code is one-time use.
  await assert.rejects(() => linkChildByCode(store, guardianActor, code, fixedClock), /Invalid or expired link code/);
});

test('a guardian cannot link their own account as a child', async () => {
  const store = new MemoryGuardianStore();
  const status = await getConsentStatus(store, guardianActor.userId, fixedClock);
  await assert.rejects(
    () => linkChildByCode(store, guardianActor, status.linkCode, fixedClock),
    /cannot link your own account/,
  );
});

test('guardians list only their own active children', async () => {
  const store = new MemoryGuardianStore();
  const clock = mutableClock();
  store.seedLearnerProfile(sampleProfile(CHILD_ID));
  store.seedLearnerProfile(sampleProfile(CHILD_ID_TWO));
  const status = await getConsentStatus(store, CHILD_ID, clock);
  await linkChildByCode(store, guardianActor, status.linkCode, clock);
  const own = await listLinkedChildren(store, guardianActor);
  assert.deepEqual(own.map((child) => child.learnerId), [CHILD_ID]);
  // Another guardian sees nothing, even for a link owned by someone else.
  const other = await listLinkedChildren(store, { userId: 'sample-guardian-other', role: 'guardian' });
  assert.deepEqual(other, []);
});
