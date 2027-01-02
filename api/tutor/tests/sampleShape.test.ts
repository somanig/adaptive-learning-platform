import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MemoryFlagReader,
  MemoryTutorRateLimiter,
  MemoryTutorStore,
  type TutorProvider,
  type TutorProviderRequest,
  type TutorProviderResult,
} from '../index';
import { askTutor } from '../service';
import type { TutorAskContext, TutorResponse } from '../types';

// Checks the response and log shapes against the made-up sample exchange file
// next to these tests.

interface SampleExchange {
  request: TutorAskContext;
  providerText: string;
  response: TutorResponse;
  log: Record<string, unknown>;
}

const sample = JSON.parse(
  readFileSync(new URL('./samples/sample-exchange.json', import.meta.url), 'utf8'),
) as SampleExchange;

class SampleProvider implements TutorProvider {
  public readonly providerId = 'test_provider';
  public async generate(_request: TutorProviderRequest): Promise<TutorProviderResult> {
    return {
      status: 'OK',
      providerId: this.providerId,
      modelVersion: 'test-model-v1',
      text: sample.providerText,
      latencyMs: 0,
    };
  }
}

test('sample exchange: response and log match the recorded sample shape', async () => {
  const store = new MemoryTutorStore();
  const res = await askTutor(
    {
      provider: new SampleProvider(),
      store,
      flags: new MemoryFlagReader({ 'tutor.enabled': true }),
      limiter: new MemoryTutorRateLimiter(10, 60_000),
      clock: () => new Date(sample.log.at as string),
      ids: () => sample.log.id as string,
    },
    sample.request,
  );

  assert.deepEqual(res, sample.response);
  assert.deepEqual(Object.keys(res).sort(), Object.keys(sample.response).sort());

  const logs = await store.listExchanges();
  assert.equal(logs.length, 1);
  assert.deepEqual(logs[0], sample.log);
  assert.deepEqual(Object.keys(logs[0]).sort(), Object.keys(sample.log).sort());
});
