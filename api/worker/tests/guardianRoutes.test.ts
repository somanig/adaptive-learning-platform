import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, seedGuardianLink, VALID_TOKEN } from './helpers';

describe('api worker guardian routes', () => {
  it('lists only the linked children of the caller', async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    const own = await app.fetch(requestJson('/api/guardian/children', 'GET', VALID_TOKEN));
    assert.equal(own.status, 200);
    const ownBody = await own.json() as { children: Array<{ learnerId: string; consentActive: boolean }> };
    assert.equal(ownBody.children.length, 1);
    assert.equal(ownBody.children[0]?.learnerId, 'student-a');
    assert.equal(ownBody.children[0]?.consentActive, false);
    const other = createTestApp({ subject: 'guardian-b' });
    const otherResponse = await other.app.fetch(requestJson('/api/guardian/children', 'GET', VALID_TOKEN));
    const otherBody = await otherResponse.json() as { children: unknown[] };
    assert.deepEqual(otherBody.children, []);
  });

  it('grants and withdraws consent for a linked child', async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    const grant = await app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-a',
        scope: 'practice',
        granted: true,
      }),
    );
    assert.equal(grant.status, 200);
    assert.deepEqual(await grant.json(), {
      ok: true,
      learnerId: 'student-a',
      scope: 'practice',
      granted: true,
    });
    assert.equal((await guardian.listActiveConsentsForGuardianChild('student-a', 'guardian-a')).length, 1);
    const withdraw = await app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-a',
        scope: 'practice',
        granted: false,
      }),
    );
    assert.equal(withdraw.status, 200);
    assert.equal((await guardian.listActiveConsentsForGuardianChild('student-a', 'guardian-a')).length, 0);
  });

  it('returns 400 for an unknown consent scope', async () => {
    const { app, guardian } = createTestApp({ subject: 'guardian-a' });
    await seedGuardianLink(guardian, 'guardian-a', 'student-a');
    const response = await app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-a',
        scope: 'marketing',
        granted: true,
      }),
    );
    assert.equal(response.status, 400);
  });
});
