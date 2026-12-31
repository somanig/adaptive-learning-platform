import assert from 'node:assert/strict';
import test from 'node:test';
import type { ConsentRecord, DataRequest, GuardianLink } from '../ports';
import { MemoryAuditSink, MemoryGuardianStore } from '../memory';

function link(id: string, learnerId: string, guardianId: string | null, status: GuardianLink['status'], code: string | null = null): GuardianLink {
  return {
    id, guardianId, learnerId, linkCode: code, status,
    createdAt: '2026-12-31T00:00:00.000Z', updatedAt: '2026-12-31T00:00:00.000Z',
  };
}
function consent(id: string, learnerId: string, guardianId: string, scope: ConsentRecord['scope'], withdrawnAt: string | null = null): ConsentRecord {
  return {
    id, learnerId, guardianId, scope, version: 'v1',
    grantedAt: '2026-12-31T00:00:00.000Z', withdrawnAt,
  };
}
function request(id: string, type: DataRequest['type'], learnerId: string | null): DataRequest {
  return {
    id, type, requestedBy: 'sample-guardian-1', learnerId, status: 'pending',
    createdAt: '2026-12-31T00:00:00.000Z', completedAt: null,
  };
}

test('links are found by pending code and activated in place', async () => {
  const store = new MemoryGuardianStore();
  await store.createPendingLink(link('link-one', 'sample-child-1', null, 'pending', 'ABC234'));
  const pending = await store.findPendingLinkByCode('ABC234');
  assert.equal(pending?.id, 'link-one');
  const active = await store.activateLink('link-one', 'sample-guardian-1', '2026-12-31T01:00:00.000Z');
  assert.equal(active?.status, 'active');
  assert.equal(active?.linkCode, null);
  assert.equal(await store.findPendingLinkByCode('ABC234'), null);
  assert.equal((await store.getActiveLink('sample-guardian-1', 'sample-child-1'))?.id, 'link-one');
  assert.equal(await store.getActiveLink('sample-guardian-2', 'sample-child-1'), null);
});

test('returns defensive copies and scopes lists to the caller', async () => {
  const store = new MemoryGuardianStore();
  const input = link('link-a', 'sample-child-1', 'sample-guardian-1', 'active');
  await store.createPendingLink(input);
  input.status = 'revoked';
  assert.equal((await store.getLink('link-a'))?.status, 'active');
  const loaded = await store.getLink('link-a');
  if (loaded) loaded.status = 'revoked';
  assert.equal((await store.getLink('link-a'))?.status, 'active');

  await store.createPendingLink(link('link-b', 'sample-child-1', 'sample-guardian-2', 'active'));
  assert.deepEqual(
    (await store.listActiveLinksByGuardian('sample-guardian-1')).map((x) => x.id),
    ['link-a'],
  );
});

test('activated links stay scoped and old active consents require an active link', async () => {
  const store = new MemoryGuardianStore();
  await store.createPendingLink(link('link-one', 'sample-child-1', null, 'pending', 'ABC234'));
  await store.activateLink('link-one', 'sample-guardian-1', '2026-12-31T01:00:00.000Z');
  await store.createConsent(consent('consent-one', 'sample-child-1', 'sample-guardian-1', 'practice'));
  assert.deepEqual((await store.listActiveConsentsByLearner('sample-child-1')).map((x) => x.id), ['consent-one']);
  assert.equal(await store.findActiveConsent('sample-child-1', 'sample-guardian-1', 'practice').then((x) => x?.id), 'consent-one');
  assert.equal(await store.findActiveConsent('sample-child-1', 'sample-guardian-2', 'practice'), null);
  assert.equal(await store.findActiveConsent('sample-child-1', 'sample-guardian-1', 'all'), null);

  // Another guardian's consent records do not become active without a link.
  await store.createConsent(consent('consent-two', 'sample-child-1', 'sample-guardian-2', 'all'));
  assert.deepEqual(
    (await store.listActiveConsentsByLearner('sample-child-1')).map((x) => x.guardianId),
    ['sample-guardian-1'],
  );
});

test('withdrawConsents only touches matching active rows and delete removes all rows for a learner', async () => {
  const store = new MemoryGuardianStore();
  await store.createPendingLink(link('link-one', 'sample-child-1', 'sample-guardian-1', 'active'));
  await store.createPendingLink(link('link-two', 'sample-child-2', 'sample-guardian-2', 'active'));
  await store.createConsent(consent('c-practice', 'sample-child-1', 'sample-guardian-1', 'practice'));
  await store.createConsent(consent('c-all', 'sample-child-1', 'sample-guardian-1', 'all'));
  await store.createConsent(consent('c-other', 'sample-child-2', 'sample-guardian-2', 'all'));

  const withdrawn = await store.withdrawConsents(
    'sample-child-1', 'sample-guardian-1', ['practice', 'all'], '2026-12-31T02:00:00.000Z',
  );
  assert.equal(withdrawn, 2);
  assert.equal((await store.listActiveConsentsForGuardianChild('sample-child-1', 'sample-guardian-1')).length, 0);
  assert.equal((await store.listConsentsForGuardianChild('sample-child-1', 'sample-guardian-1')).length, 2);
  assert.equal((await store.listActiveConsentsByLearner('sample-child-2')).length, 1);

  const deletedConsents = await store.deleteConsentsByLearner('sample-child-1');
  assert.equal(deletedConsents, 2);
  assert.deepEqual(await store.listConsentsByLearner('sample-child-1'), []);
  const deletedLinks = await store.deleteLinksByLearner('sample-child-1');
  assert.equal(deletedLinks, 1);
  assert.deepEqual(await store.listLinksByLearner('sample-child-1'), []);
});

test('data requests complete once and clear the learner id only on delete', async () => {
  const store = new MemoryGuardianStore();
  await store.createDataRequest(request('req-export', 'export', 'sample-child-1'));
  const completedExport = await store.completeDataRequest('req-export', '2026-12-31T01:00:00.000Z', false);
  assert.equal(completedExport?.status, 'done');
  assert.equal(completedExport?.learnerId, 'sample-child-1');

  await store.createDataRequest(request('req-delete', 'delete', null));
  const completedDelete = await store.completeDataRequest('req-delete', '2026-12-31T02:00:00.000Z', true);
  assert.equal(completedDelete?.learnerId, null);
  assert.equal(await store.completeDataRequest('missing', '2026-12-31T02:00:00.000Z', true), null);
  assert.equal((await store.listDataRequests()).length, 2);
});

test('audit sink keeps entries in order and returns copies', async () => {
  const sink = new MemoryAuditSink();
  const entry = {
    id: 'audit-one',
    actor: 'sample-guardian-1',
    action: 'guardian.consent_withdrawn',
    target: null,
    at: '2026-12-31T00:00:00.000Z',
    counts: { withdrawn: 1 },
  };
  await sink.record(entry);
  entry.counts = { withdrawn: 99 };
  const loaded = await sink.list();
  assert.equal(loaded.length, 1);
  assert.deepEqual(loaded[0]?.counts, { withdrawn: 1 });
});
