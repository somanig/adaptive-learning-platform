import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import { selectCalibratedP6Question } from '../server/services/p6CalibratedSelection';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import { createQuestionBankClientAdapter } from '../src/lib/questionBankClientAdapter';
import type { QuestionBankRepository } from '../server/lib/questionBankRepository';

test('P6 selection uses authored levels, honours purpose and rejects withdrawn records', async () => {
  const corpus = getServerStaticFallbackCorpus();
  const sample = corpus.publicRecords.find((q) => q.level === 'P6' && q.pathway === 'Standard' &&
    q.purpose === 'guided_practice' && corpus.confidentialById.get(q.questionId)?.internalDifficultyLevel === 1);
  assert.ok(sample);
  const repo = {
    getPublicQuestionById: async (id: string) => ({ item: corpus.publicById.get(id) ?? null, source: 'static_fallback' }),
    getConfidentialQuestionDetail: async () => { throw new Error('Unexpected private lookup'); },
  } as unknown as Pick<QuestionBankRepository, 'getPublicQuestionById' | 'getConfidentialQuestionDetail'>;
  const request = {
    objectiveId: sample.objectiveId, level: 'P6' as const, pathway: 'Standard' as const,
    purpose: 'guided_practice' as const, targetLevel: 10, exposedQuestionIds: [],
    recentVariantFamilies: [], recentFormats: [], allowPurposeFallback: false,
  };
  const chosen = await selectCalibratedP6Question(request, repo);
  assert.ok(chosen);
  assert.equal(chosen.question.purpose, request.purpose);
  assert.equal(corpus.confidentialById.get(chosen.question.questionId)?.internalDifficultyLevel, 10);
  const withdrawn = { ...repo, getPublicQuestionById: async () => ({ item: null, source: 'static_fallback' as const }) };
  assert.equal(await selectCalibratedP6Question(request, withdrawn), null);
  assert.equal(await selectCalibratedP6Question({ ...request, pathway: 'Foundation' }, repo), null);
});

test('P6 selection HTTP response excludes authored level and answer keys', async () => {
  const corpus = getServerStaticFallbackCorpus();
  const sample = corpus.publicRecords.find((q) => q.level === 'P6' && q.pathway === 'Standard' && q.purpose === 'guided_practice' && corpus.confidentialById.get(q.questionId)?.internalDifficultyLevel === 1);
  assert.ok(sample);
  const app = createServerApp({ env: loadServerEnv({ NODE_ENV: 'test', FIREBASE_USE_ADC: 'false' }) });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  try {
    const response = await fetch('http://127.0.0.1:' + address.port + '/api/question-bank/select-p6', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ objectiveId: sample.objectiveId, level: 'P6', pathway: 'Standard', purpose: 'guided_practice', targetLevel: 1 }),
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { question: Record<string, unknown> | null };
    assert.ok(body.question);
    for (const field of ['difficultyLevel', 'internalDifficultyLevel', 'canonicalAnswer', 'evaluator']) {
      assert.equal(field in body.question, false);
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('student evaluation sends the signed-in token and fails closed without one', async () => {
  let calls = 0;
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    calls++;
    assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer test-token');
    return new Response(JSON.stringify({ found: true, outcome: 'correct', score: 1 }), { status: 200 });
  }) as typeof fetch;
  const params = { questionId: 'q1', rawInput: '2', isSkipped: false };
  const signedIn = createQuestionBankClientAdapter({ fetchImpl, getAuthToken: async () => 'test-token' });
  assert.equal((await signedIn.evaluateAnswer?.(params))?.outcome, 'correct');
  const signedOut = createQuestionBankClientAdapter({ fetchImpl, getAuthToken: async () => null });
  assert.equal((await signedOut.evaluateAnswer?.(params))?.verified, false);
  assert.equal(calls, 1);
});
