import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryGuardianStore } from '../../guardian';
import { createTestApp, requestJson, VALID_TOKEN } from './helpers';

describe('api worker error mapping', () => {
  it('maps a module error to a safe 500 reply with no internals', async () => {
    const guardian = new MemoryGuardianStore();
    guardian.listActiveLinksByGuardian = async () => {
      throw new Error('SQLITE_ERROR: no such table; password=hunter2');
    };
    const { app } = createTestApp({ subject: 'guardian-a', overrides: { guardianStore: guardian } });
    const response = await app.fetch(requestJson('/api/guardian/children', 'GET', VALID_TOKEN));
    assert.equal(response.status, 500);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const text = await response.text();
    assert.equal(text.includes('SQLITE'), false);
    assert.equal(text.includes('password'), false);
    assert.deepEqual(JSON.parse(text), {
      error: 'internal',
      message: 'Something went wrong. Please try again.',
    });
  });

  it('maps a guardian module error to its safe status and code', async () => {
    const { app } = createTestApp({ subject: 'guardian-a' });
    const response = await app.fetch(
      requestJson('/api/guardian/consent', 'POST', VALID_TOKEN, {
        learnerId: 'student-b',
        scope: 'practice',
        granted: true,
      }),
    );
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), {
      error: 'link_required',
      message: 'No active guardian link for this child.',
    });
  });

  it('returns 400 for a malformed JSON body', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, '{not json'),
    );
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: 'bad_request',
      message: 'Invalid JSON body.',
    });
  });

  it('returns 400 for invalid route input', async () => {
    const { app } = createTestApp();
    const response = await app.fetch(
      requestJson('/api/practice/sessions', 'POST', VALID_TOKEN, { kind: 'exam', objectiveId: 'obj-1' }),
    );
    assert.equal(response.status, 400);
    const body = await response.json() as { error: string; message: string };
    assert.equal(body.error, 'bad_request');
    assert.match(body.message, /kind must be one of/);
  });

  it('does not expose a module message from a failed practice write', async () => {
    const { app, practice } = createTestApp();
    await practice.createSession({
      id: 'session-b',
      learnerId: 'student-b',
      kind: 'practice',
      objectiveId: 'obj-1',
      startedAt: '2026-01-01T00:00:00.000Z',
      endedAt: null,
    });
    const response = await app.fetch(
      requestJson('/api/practice/attempts', 'POST', VALID_TOKEN, {
        attemptId: 'attempt-1',
        sessionId: 'session-b',
        objectiveId: 'obj-1',
        generatedItemId: 'gen-1',
        question: { text: 'What is 3 + 4?', answer: '7', format: 'numeric' },
        response: '7',
      }),
    );
    assert.equal(response.status, 500);
    const text = await response.text();
    assert.equal(text.includes('Session does not belong'), false);
  });
});
