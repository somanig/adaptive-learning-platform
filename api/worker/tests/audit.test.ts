import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemorySharedStore } from '../../shared';
import { createTestApp, requestJson, seedGuardianLink, VALID_TOKEN } from './helpers';

describe('api worker request audit', () => {
  it('writes one audit line per request, including 401 and 404 replies', async () => {
    const { app, shared } = createTestApp({ subject: 'student-a' });
    await app.fetch(requestJson('/api/health', 'GET', null));
    await app.fetch(requestJson('/api/unknown', 'GET', null));
    await app.fetch(requestJson('/api/me', 'GET', null));
    await app.fetch(requestJson('/api/me', 'GET', VALID_TOKEN));
    const lines = await shared.listAudit(100);
    assert.equal(lines.length, 4);
    assert.ok(lines.every((line) => line.action === 'api.request'));
    const identityLines = lines.filter((line) => line.target === 'identity.me');
    assert.equal(identityLines.length, 2);
    assert.deepEqual(identityLines.map((line) => line.actor).sort(), ['student-a', null].sort());
    assert.equal(lines.find((line) => line.target === 'health.get')?.actor, null);
    assert.equal(lines.find((line) => line.target === 'unmatched')?.actor, null);
  });

  it('keeps request details out of the audit line', async () => {
    const { app, shared } = createTestApp({ subject: 'student-a' });
    await app.fetch(
      requestJson('/api/practice/sessions?answer=secret-value', 'POST', VALID_TOKEN, {
        kind: 'practice',
        objectiveId: 'obj-1',
        note: 'private note',
      }),
    );
    const lines = await shared.listAudit(100);
    assert.equal(lines.length, 1);
    const text = JSON.stringify(lines[0]);
    assert.equal(text.includes('secret-value'), false);
    assert.equal(text.includes('private note'), false);
    assert.equal(lines[0]?.target, 'practice.sessions.create');
    assert.equal(lines[0]?.actor, 'student-a');
  });

  it('fails closed when the audit write fails', async () => {
    const shared = new MemorySharedStore();
    shared.appendAudit = async () => {
      throw new Error('audit store offline');
    };
    const { app } = createTestApp({ overrides: { sharedStore: shared } });
    const response = await app.fetch(requestJson('/api/health', 'GET', null));
    assert.equal(response.status, 500);
    const text = await response.text();
    assert.equal(text.includes('audit store offline'), false);
    assert.deepEqual(JSON.parse(text), {
      error: 'internal',
      message: 'Something went wrong. Please try again.',
    });
  });

  it('keeps child ids out of the guardian audit line', async () => {
    const { app, guardian, shared } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    const grant = await app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-a',
        scope: 'practice',
        granted: true,
      }),
    );
    const withdraw = await app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-a',
        scope: 'practice',
        granted: false,
      }),
    );
    assert.equal(grant.status, 200);
    assert.equal(withdraw.status, 200);
    const lines = await shared.listAudit(100);
    const withdrawal = lines.find((line) => line.action === 'guardian.consent_withdrawn');
    assert.ok(withdrawal);
    assert.equal(JSON.stringify(withdrawal).includes('student-a'), false);
    assert.equal(withdrawal.actor, 'guardian-a');
    assert.equal(lines.filter((line) => line.action === 'api.request').length, 2);
  });
});
