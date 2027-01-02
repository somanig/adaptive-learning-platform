import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTestApp, requestJson, seedGuardianLink } from './helpers';

// TASK-089 over the real router: a parent assigns, the child sees it at the top.
const GUARDIAN_TOKEN = 'guardian.token.value';
const STUDENT_TOKEN = 'student.token.value';
const OTHER_STUDENT_TOKEN = 'other-student.token.value';
const FIXED_NOW = new Date('2026-01-06T12:00:00.000Z');
const TOPIC_ID = 'p4_equivalent_fractions';

function twoRoleVerifier() {
  const subjects: Record<string, string> = {
    [GUARDIAN_TOKEN]: 'guardian-a',
    [STUDENT_TOKEN]: 'student-a',
    [OTHER_STUDENT_TOKEN]: 'student-b',
  };
  return {
    async verify(token: string) {
      const subject = subjects[token];
      if (!subject) throw new Error('invalid token');
      return { subject, issuedAt: 1_000, expiresAt: 2_000, authTime: 1_000, emailVerified: true };
    },
  };
}

function app() {
  return createTestApp({ overrides: { verifier: twoRoleVerifier(), now: () => FIXED_NOW } });
}

async function seedReleasedTopic(context: ReturnType<typeof app>, topicId = TOPIC_ID) {
  await context.content.putRelease({
    id: `release-${topicId}`,
    objectiveId: topicId,
    itemIds: [`item-${topicId}-1`],
    itemContentHashes: { [`item-${topicId}-1`]: 'synthetic-hash' },
    releasedBy: 'admin-a',
    at: '2026-01-01T00:00:00.000Z',
    batchId: `batch-${topicId}`,
    active: true,
  });
}

describe('api worker homework routes', () => {
  it('a parent assigns a released topic and the child sees it at the top', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');
    await seedReleasedTopic(context);

    const assign = await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, { learnerId: 'student-a', topicId: TOPIC_ID }),
    );
    assert.equal(assign.status, 201);
    const assigned = (await assign.json()) as { assignment: { id: string; status: string; dueAt: string } };
    assert.equal(assigned.assignment.status, 'open');
    assert.equal(Date.parse(assigned.assignment.dueAt), FIXED_NOW.getTime() + 7 * 24 * 60 * 60 * 1000);

    const childList = await context.app.fetch(requestJson('/api/learning/homework', 'GET', STUDENT_TOKEN));
    assert.equal(childList.status, 200);
    const body = (await childList.json()) as { homework: Array<{ id: string; position: number; isOverdue: boolean }> };
    assert.equal(body.homework.length, 1);
    assert.equal(body.homework[0]?.id, assigned.assignment.id);
    assert.equal(body.homework[0]?.position, 1);
    assert.equal(body.homework[0]?.isOverdue, false);
  });

  it('an unlinked guardian cannot assign work for a child', async () => {
    const context = app();
    await seedReleasedTopic(context);

    const response = await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, { learnerId: 'student-a', topicId: TOPIC_ID }),
    );
    assert.equal(response.status, 403);
  });

  it('an unreleased topic cannot be assigned', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');

    const response = await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, { learnerId: 'student-a', topicId: 'p4_unreleased' }),
    );
    assert.equal(response.status, 400);
  });

  it('a due date in the past is refused', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');
    await seedReleasedTopic(context);

    const response = await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, {
        learnerId: 'student-a',
        topicId: TOPIC_ID,
        dueAt: '2026-01-01T00:00:00.000Z',
      }),
    );
    assert.equal(response.status, 400);
  });

  it('the child completes the work and it moves to the bottom of the list', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');
    await seedReleasedTopic(context);
    await seedReleasedTopic(context, 'p4_second_topic');

    const first = (await (await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, { learnerId: 'student-a', topicId: TOPIC_ID }),
    )).json()) as { assignment: { id: string } };
    await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, {
        learnerId: 'student-a',
        topicId: 'p4_second_topic',
        dueAt: '2026-01-20T00:00:00.000Z',
      }),
    );

    const complete = await context.app.fetch(
      requestJson('/api/learning/homework/complete', 'POST', STUDENT_TOKEN, { assignmentId: first.assignment.id }),
    );
    assert.equal(complete.status, 200);

    const list = (await (await context.app.fetch(requestJson('/api/learning/homework', 'GET', STUDENT_TOKEN))).json()) as {
      homework: Array<{ id: string; status: string; position: number }>;
    };
    assert.deepEqual(list.homework.map((entry) => entry.status), ['open', 'done']);
    assert.equal(list.homework[1]?.id, first.assignment.id);
  });

  it('a child cannot complete another child’s work', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');
    await seedReleasedTopic(context);
    const assigned = (await (await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, { learnerId: 'student-a', topicId: TOPIC_ID }),
    )).json()) as { assignment: { id: string } };

    const response = await context.app.fetch(
      requestJson('/api/learning/homework/complete', 'POST', OTHER_STUDENT_TOKEN, { assignmentId: assigned.assignment.id }),
    );
    assert.equal(response.status, 404);
  });

  it('a guardian cannot read homework for a child they are not linked to', async () => {
    const context = app();
    const response = await context.app.fetch(
      requestJson('/api/guardian/homework?learnerId=student-a', 'GET', GUARDIAN_TOKEN),
    );
    assert.equal(response.status, 403);
  });

  it('a child cannot assign work, and no token means no access', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');
    await seedReleasedTopic(context);

    const asChild = await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', STUDENT_TOKEN, { learnerId: 'student-a', topicId: TOPIC_ID }),
    );
    assert.equal(asChild.status, 403);

    const anonymous = await context.app.fetch(requestJson('/api/learning/homework', 'GET', 'not-a-token'));
    assert.equal(anonymous.status, 401);
  });

  it('a parent reads the same list the child sees', async () => {
    const context = app();
    await seedGuardianLink(context.guardian, 'guardian-a', 'student-a');
    await seedReleasedTopic(context);
    await context.app.fetch(
      requestJson('/api/guardian/homework', 'POST', GUARDIAN_TOKEN, { learnerId: 'student-a', topicId: TOPIC_ID }),
    );

    const parentView = await context.app.fetch(
      requestJson('/api/guardian/homework?learnerId=student-a', 'GET', GUARDIAN_TOKEN),
    );
    assert.equal(parentView.status, 200);
    const body = (await parentView.json()) as { homework: Array<{ topicId: string; position: number }> };
    assert.deepEqual(body.homework.map((entry) => entry.topicId), [TOPIC_ID]);
    assert.equal(body.homework[0]?.position, 1);
  });
});
