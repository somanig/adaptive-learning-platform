import test from 'node:test';
import assert from 'node:assert/strict';
import { createHttpQuestionBankAdapter } from '../src/lib/questionRepository';

test('anonymous student question retrieval does not require or send an auth token', async () => {
  let capturedInit: RequestInit | undefined;
  const adapter = createHttpQuestionBankAdapter({
    baseUrl: 'https://learning.example.test/api/question-bank',
    getAuthToken: () => null,
    fetchImpl: async (_input, init) => {
      capturedInit = init;
      return new Response(JSON.stringify({
        items: [],
        totalMatched: 0,
        pageSize: 50,
        nextCursor: null,
        hasMore: false,
        source: 'static_fallback',
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  const result = await adapter.queryPublic({ cohort: 'P1', publicationStatus: 'published' });
  assert.deepEqual(result.items, []);
  assert.equal(result.source, 'static_fallback');
  assert.equal(new Headers(capturedInit?.headers).get('authorization'), null);
});

test('anonymous question retrieval remains paginated and filtered by the requested cohort', async () => {
  let requestedUrl = '';
  const adapter = createHttpQuestionBankAdapter({
    baseUrl: 'https://learning.example.test/api/question-bank',
    fetchImpl: async (input) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify({
        items: [],
        totalMatched: 0,
        pageSize: 50,
        nextCursor: null,
        hasMore: false,
        source: 'firestore',
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  await adapter.queryPublic({ cohort: 'P5_Standard', objectiveId: 'p5_fraction_compare', limit: 25 });
  const url = new URL(requestedUrl);
  assert.equal(url.searchParams.get('cohort'), 'P5_Standard');
  assert.equal(url.searchParams.get('objectiveId'), 'p5_fraction_compare');
  assert.equal(url.searchParams.get('limit'), '25');
});
