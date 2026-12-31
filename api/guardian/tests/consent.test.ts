import assert from 'node:assert/strict';
import test from 'node:test';
import { grantOrWithdrawConsent, isConsentActive, requirePracticeConsent } from '../consent';
import { isGuardianError } from '../errors';
import { getConsentStatus, linkChildByCode } from '../linking';
import { MemoryAuditSink, MemoryGuardianStore } from '../memory';
import { CHILD_ID, fixedClock, guardianActor, otherGuardianActor } from './helpers';

async function linkedStore(): Promise<MemoryGuardianStore> {
  const store = new MemoryGuardianStore();
  const status = await getConsentStatus(store, CHILD_ID, fixedClock);
  await linkChildByCode(store, guardianActor, status.linkCode, fixedClock);
  return store;
}

test('unknown consent scope is refused', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  await assert.rejects(
    () => grantOrWithdrawConsent(store, audit, guardianActor, {
      learnerId: CHILD_ID, scope: 'billing', granted: true,
    }, fixedClock),
    (error: unknown) => {
      assert.ok(isGuardianError(error));
      assert.equal(error.code, 'invalid_input');
      assert.equal(error.status, 400);
      return true;
    },
  );
  assert.equal(await isConsentActive(store, CHILD_ID), false);
});

test('non-boolean granted or missing learner is refused', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  await assert.rejects(
    () => grantOrWithdrawConsent(store, audit, guardianActor, {
      learnerId: CHILD_ID, scope: 'all', granted: 'yes',
    }, fixedClock),
    /learnerId, valid scope, and boolean granted are required/,
  );
  await assert.rejects(
    () => grantOrWithdrawConsent(store, audit, guardianActor, { scope: 'all', granted: true }, fixedClock),
    /learnerId, valid scope, and boolean granted are required/,
  );
});

test('only practice or all scope lets a child practise; analytics does not', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'analytics', granted: true,
  }, fixedClock);
  assert.equal(await isConsentActive(store, CHILD_ID), false);
  await assert.rejects(() => requirePracticeConsent(store, CHILD_ID), /Guardian consent is required/);

  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'practice', granted: true,
  }, fixedClock);
  assert.equal(await isConsentActive(store, CHILD_ID), true);
  await requirePracticeConsent(store, CHILD_ID);
});

test('withdrawing the practice scope blocks practice again and audits without child data', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'practice', granted: true,
  }, fixedClock);
  await requirePracticeConsent(store, CHILD_ID);
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'practice', granted: false,
  }, fixedClock);
  await assert.rejects(() => requirePracticeConsent(store, CHILD_ID), /Guardian consent is required/);
  const entries = await audit.list();
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.action, 'guardian.consent_withdrawn');
  assert.equal(entries[0]?.actor, guardianActor.userId);
  assert.equal(entries[0]?.target, null);
  const text = JSON.stringify(entries[0]);
  assert.equal(text.includes(CHILD_ID), false);
  assert.equal(text.toLowerCase().includes('name'), false);
});

test('withdrawing all scope withdraws practice and analytics too', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  for (const scope of ['practice', 'analytics', 'all'] as const) {
    await grantOrWithdrawConsent(store, audit, guardianActor, {
      learnerId: CHILD_ID, scope, granted: true,
    }, fixedClock);
  }
  await grantOrWithdrawConsent(store, audit, guardianActor, {
    learnerId: CHILD_ID, scope: 'all', granted: false,
  }, fixedClock);
  const status = await getConsentStatus(store, CHILD_ID, fixedClock);
  assert.equal(status.active, false);
  assert.deepEqual(status.scopes, []);
  assert.equal(await isConsentActive(store, CHILD_ID), false);
});

test('granting the same active scope twice does not create duplicate consents', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  for (let i = 0; i < 2; i += 1) {
    await grantOrWithdrawConsent(store, audit, guardianActor, {
      learnerId: CHILD_ID, scope: 'all', granted: true,
    }, fixedClock);
  }
  const active = await store.listActiveConsentsForGuardianChild(CHILD_ID, guardianActor.userId);
  assert.equal(active.length, 1);
});

test('a wrong guardian cannot change consent and a child without a link has no active consent', async () => {
  const store = await linkedStore();
  const audit = new MemoryAuditSink();
  await assert.rejects(
    () => grantOrWithdrawConsent(store, audit, otherGuardianActor, {
      learnerId: CHILD_ID, scope: 'all', granted: true,
    }, fixedClock),
    /No active guardian link for this child/,
  );
  // Consent rows without an active link do not count.
  await store.createConsent({
    id: 'orphan-consent',
    learnerId: 'sample-child-unlinked',
    guardianId: otherGuardianActor.userId,
    scope: 'all',
    version: 'v1',
    grantedAt: '2026-12-31T04:00:00.000Z',
    withdrawnAt: null,
  });
  assert.equal(await isConsentActive(store, 'sample-child-unlinked'), false);
});

test('a child without any link is blocked from practice', async () => {
  const store = new MemoryGuardianStore();
  assert.equal(await isConsentActive(store, 'sample-child-no-link'), false);
  await assert.rejects(() => requirePracticeConsent(store, 'sample-child-no-link'), /Guardian consent is required/);
});
