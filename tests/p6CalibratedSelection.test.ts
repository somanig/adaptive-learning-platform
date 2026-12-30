import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { getServerStaticFallbackCorpus } from '../server/lib/questionBankStaticFallback';
import { selectCalibratedP6Question } from '../server/services/p6CalibratedSelection';
import { createServerApp } from '../server/app';
import { loadServerEnv } from '../server/lib/env';
import { createQuestionBankClientAdapter } from '../src/lib/questionBankClientAdapter';
import type { QuestionBankRepository } from '../server/lib/questionBankRepository';

test('P6 selection refuses technical-preview content before independent approval', async () => {
  const corpus = getServerStaticFallbackCorpus();
  const candidate = [...corpus.confidentialById.values()].find((q) =>
    q.objectiveId.startsWith('p6s_bank_') && q.internalDifficultyLevel === 1,
  );
  assert.ok(candidate);
  const repo = {
    getPublicQuestionById: async () => ({ item: null, source: 'static_fallback' }),
    getConfidentialQuestionDetail: async () => { throw new Error('Unapproved preview must not trigger private lookup'); },
  } as unknown as Pick<QuestionBankRepository, 'getPublicQuestionById' | 'getConfidentialQuestionDetail'>;
  const request = {
    objectiveId: candidate.objectiveId, level: 'P6' as const, pathway: 'Standard' as const,
    purpose: 'guided_practice' as const, targetLevel: 10, exposedQuestionIds: [],
    recentVariantFamilies: [], recentFormats: [], allowPurposeFallback: false,
  };
  assert.equal(await selectCalibratedP6Question(request, repo), null);
  assert.equal(await selectCalibratedP6Question({ ...request, pathway: 'Foundation' }, repo), null);
});

test('P6 selection HTTP response returns no technical-preview question before approval', async () => {
  const corpus = getServerStaticFallbackCorpus();
  const candidate = [...corpus.confidentialById.values()].find((q) =>
    q.objectiveId.startsWith('p6s_bank_') && q.internalDifficultyLevel === 1,
  );
  assert.ok(candidate);
  const app = createServerApp({ env: loadServerEnv({ NODE_ENV: 'test', FIREBASE_USE_ADC: 'false' }) });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  try {
    const response = await fetch('http://127.0.0.1:' + address.port + '/api/question-bank/select-p6', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ objectiveId: candidate.objectiveId, level: 'P6', pathway: 'Standard', purpose: 'guided_practice', targetLevel: 1 }),
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { question: Record<string, unknown> | null };
    assert.equal(body.question, null);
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
