import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

const QUESTION = { text: 'What is 3 + 4?', answer: '7', format: 'numeric', steps: ['3 + 4 = 7'] };

async function startSession(app: Awaited<ReturnType<typeof createTestApp>>['app']): Promise<string> {
  const response = await app.fetch(
    requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, {
      kind: 'practice',
      objectiveId: 'obj-1',
    }),
  );
  assert.equal(response.status, 201);
  const body = await response.json() as { session: { id: string } };
  return body.session.id;
}

describe('api worker practice routes', () => {
  it('starts a session for the verified learner and ignores a body learner id', async () => {
    const { app, practice } = createTestApp({ subject: 'student-a' });
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, {
        kind: 'practice',
        objectiveId: 'obj-1',
        learnerId: 'student-b',
      }),
    );
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const body = await response.json() as {
      session: { learnerId: string; kind: string; objectiveId: string; endedAt: string | null };
    };
    assert.equal(body.session.learnerId, 'student-a');
    assert.equal(body.session.kind, 'practice');
    assert.equal(body.session.objectiveId, 'obj-1');
    assert.equal(body.session.endedAt, null);
    assert.equal((await practice.listSessionsByLearner('student-b')).length, 0);
  });

  it('records an attempt once and answers a replay as duplicate', async () => {
    const { app, practice } = createTestApp({ subject: 'student-a' });
    const sessionId = await startSession(app);
    const payload = {
      attemptId: 'attempt-1',
      sessionId,
      objectiveId: 'obj-1',
      generatedItemId: 'gen-1',
      question: QUESTION,
      response: '7',
      timeMs: 1200,
      hintsUsed: 0,
    };
    const first = await app.fetch(requestJson('/api/practice/attempts', 'POST', VALID_TOKEN, payload));
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('Cache-Control'), 'no-store');
    const firstBody = await first.json() as {
      outcome: string; correct: boolean; correctAnswer: string; duplicate: boolean;
    };
    assert.equal(firstBody.outcome, 'correct');
    assert.equal(firstBody.correct, true);
    assert.equal(firstBody.correctAnswer, '7');
    assert.equal(firstBody.duplicate, false);
    const replay = await app.fetch(requestJson('/api/practice/attempts', 'POST', VALID_TOKEN, payload));
    const replayBody = await replay.json() as { duplicate: boolean };
    assert.equal(replay.status, 200);
    assert.equal(replayBody.duplicate, true);
    assert.equal((await practice.listAttemptsByLearner('student-a')).length, 1);
  });

  it('records a wrong answer as incorrect with the learner id from the token', async () => {
    const { app, practice } = createTestApp({ subject: 'student-a' });
    const sessionId = await startSession(app);
    const response = await app.fetch(
      requestJson('/api/practice/attempts', 'POST', VALID_TOKEN, {
        attemptId: 'attempt-2',
        sessionId,
        objectiveId: 'obj-1',
        generatedItemId: 'gen-1',
        question: QUESTION,
        response: '8',
        learnerId: 'student-b',
      }),
    );
    assert.equal(response.status, 200);
    const body = await response.json() as { outcome: string; correct: boolean; duplicate: boolean };
    assert.equal(body.outcome, 'incorrect');
    assert.equal(body.correct, false);
    const stored = await practice.listAttemptsByLearner('student-a');
    assert.equal(stored.length, 1);
    assert.equal(stored[0]?.outcome, 'incorrect');
  });

  it('returns 400 when the session kind or objective is missing', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, { kind: 'practice' }),
    );
    assert.equal(response.status, 400);
  });
});
