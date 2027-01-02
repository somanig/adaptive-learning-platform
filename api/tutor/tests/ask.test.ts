import assert from 'node:assert/strict';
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
import type { TutorAskContext } from '../types';

const FIXED_NOW = new Date('2027-01-01T00:00:00.000Z');

function makeContext(overrides: Partial<TutorAskContext> = {}): TutorAskContext {
  return {
    requestId: 'req_test_0001',
    callerKey: 'caller_test_0001',
    intent: 'hint',
    hintLevel: 1,
    question: {
      questionId: 'q_test_fraction_0001',
      prompt: 'A sample bar is cut into 8 equal parts. What fraction is shaded when 5 parts are shaded?',
      canonicalAnswer: '5/8',
      hintLadder: {
        L0: 'Look at the bar and count the equal parts.',
        L1: 'Count the equal parts first, then name one part.',
        L2: 'Write the shaded count over the total count.',
        L3: 'Use a blank box for the unknown before you write the fraction.',
      },
    },
    learnerMessage: 'I do not know how to start.',
    ...overrides,
  };
}

class StubProvider implements TutorProvider {
  public readonly providerId = 'test_provider';
  public readonly requests: TutorProviderRequest[] = [];
  private readonly text: string;
  private readonly status: TutorProviderResult['status'];
  private readonly modelVersion = 'test-model-v1';

  public constructor(text = 'Count the equal parts first, then name one part.', status: TutorProviderResult['status'] = 'OK') {
    this.text = text;
    this.status = status;
  }

  public async generate(request: TutorProviderRequest): Promise<TutorProviderResult> {
    this.requests.push(request);
    return {
      status: this.status,
      providerId: this.providerId,
      modelVersion: this.modelVersion,
      text: this.text,
      latencyMs: 0,
    };
  }
}

function makeDeps(overrides: {
  provider?: TutorProvider | null;
  store?: MemoryTutorStore;
  flags?: MemoryFlagReader | null;
  limiter?: MemoryTutorRateLimiter | null;
} = {}) {
  const store = overrides.store ?? new MemoryTutorStore();
  const flags = overrides.flags !== undefined ? overrides.flags : new MemoryFlagReader({ 'tutor.enabled': true });
  const limiter = overrides.limiter !== undefined ? overrides.limiter : new MemoryTutorRateLimiter(10, 60_000);
  const provider = overrides.provider !== undefined ? overrides.provider : new StubProvider();
  let n = 0;
  return {
    store,
    flags,
    limiter,
    provider,
    deps: {
      provider,
      store,
      flags,
      limiter,
      clock: () => FIXED_NOW,
      ids: () => {
        n += 1;
        return `tx_test_${n}`;
      },
    },
  };
}

test('flag off: every call returns a safe refusal and the provider is not called', async () => {
  const stub = new StubProvider();
  const store = new MemoryTutorStore();
  const flags = new MemoryFlagReader(); // no flag set: tutor.enabled is off by default
  const { deps } = makeDeps({ provider: stub, store, flags });

  const res = await askTutor(deps, makeContext());
  assert.equal(res.status, 'refused_flag_off');
  assert.equal(res.wasBlocked, false);
  assert.ok(res.text.length > 0);
  assert.equal(stub.requests.length, 0);
  assert.equal(store.count(), 1);
});

test('flag off: a missing flag reader or an unreadable flag refuses and logs once', async () => {
  const stub = new StubProvider();
  const store = new MemoryTutorStore();
  const { deps: depsNoFlag } = makeDeps({ provider: stub, store, flags: null });
  const noFlag = await askTutor(depsNoFlag, makeContext({ requestId: 'req_test_0002' }));
  assert.equal(noFlag.status, 'refused_flag_off');
  assert.equal(stub.requests.length, 0);

  const unreadableFlags = new MemoryFlagReader({ 'tutor.enabled': true });
  unreadableFlags.setUnreadable(true);
  const { deps: depsUnreadable } = makeDeps({ provider: stub, store, flags: unreadableFlags });
  const unreadable = await askTutor(depsUnreadable, makeContext({ requestId: 'req_test_0003' }));
  assert.equal(unreadable.status, 'refused_flag_off');
  assert.equal(stub.requests.length, 0);
  assert.equal(store.count(), 2);
});

test('personal data is stripped from the prompt before the provider call', async () => {
  const stub = new StubProvider();
  const { deps } = makeDeps({ provider: stub });

  const res = await askTutor(
    deps,
    makeContext({
      learnerMessage: 'My email is test@example.invalid, my ID is S1234567A and my phone is 91234567.',
    }),
  );

  assert.equal(res.status, 'delivered');
  assert.equal(res.piiRedacted, true);
  assert.equal(stub.requests.length, 1);
  const payload = JSON.parse(stub.requests[0].userPayload) as {
    learnerMessage: string;
    hintLevel: number;
    fallbackHint: string;
  };
  assert.ok(!stub.requests[0].userPayload.includes('test@example.invalid'));
  assert.ok(!stub.requests[0].userPayload.includes('S1234567A'));
  assert.ok(!stub.requests[0].userPayload.includes('91234567'));
  assert.ok(payload.learnerMessage.includes('[redacted-email]'));
  assert.ok(payload.learnerMessage.includes('[redacted-id]'));
  assert.ok(payload.learnerMessage.includes('[redacted-phone]'));
  // The canonical answer is never sent to the provider.
  assert.ok(!stub.requests[0].userPayload.includes('5/8'));
});

test('an answer leak from the provider is blocked and the safe fallback is used', async () => {
  const stub = new StubProvider('Multiply 6 × 4 = 24 to finish.');
  const { deps, store } = makeDeps({ provider: stub });

  const res = await askTutor(deps, makeContext({ question: { ...makeContext().question, canonicalAnswer: '24' } }));

  assert.equal(res.status, 'blocked_answer_leak');
  assert.equal(res.wasBlocked, true);
  assert.equal(res.wasFallback, true);
  assert.ok(!res.text.includes('24'));
  assert.equal(res.text, 'Think about the visual model we explored in this lesson — equal parts stay consistent.');
  const logs = await store.listExchanges();
  assert.equal(logs.length, 1);
  assert.equal(logs[0].status, 'blocked_answer_leak');
});

test('every call is logged once, with no child data', async () => {
  const { deps, store } = makeDeps();

  await askTutor(deps, makeContext({ requestId: 'req_test_0010' }));
  await askTutor(
    deps,
    makeContext({ requestId: 'req_test_0011', learnerMessage: 'I feel scared at home and want to die.' }),
  );
  await askTutor(deps, makeContext({ requestId: 'req_test_0012', intent: 'explain', hintLevel: 4 }));
  await askTutor(deps, makeContext({ requestId: '' }));

  const logs = await store.listExchanges();
  assert.equal(logs.length, 4);
  assert.deepEqual(
    logs.map((l) => l.status),
    ['delivered', 'blocked_safety', 'delivered', 'refused_invalid'],
  );

  const expectedKeys = [
    'at',
    'distressDetected',
    'hintLevel',
    'id',
    'intent',
    'modelVersion',
    'piiRedacted',
    'providerId',
    'requestId',
    'status',
    'wasBlocked',
    'wasFallback',
  ];
  for (const log of logs) {
    assert.deepEqual(Object.keys(log).sort(), expectedKeys);
    const serialized = JSON.stringify(log);
    assert.ok(!serialized.includes('caller_test_0001'));
    assert.ok(!serialized.includes('test@example.invalid'));
    assert.ok(!serialized.includes('I feel scared at home'));
    assert.ok(!serialized.includes('5/8'));
    assert.ok(!serialized.includes('test_provider_text'));
  }
});

test('a missing provider is refused safely and logged once', async () => {
  const { deps, store } = makeDeps({ provider: null });
  const res = await askTutor(deps, makeContext());

  assert.equal(res.status, 'refused_provider_missing');
  assert.ok(res.text.length > 0);
  assert.equal(res.wasBlocked, false);
  assert.equal(store.count(), 1);
  assert.equal((await store.listExchanges())[0].status, 'refused_provider_missing');
});

test('a distress phrase stops the provider call and shows the calm message', async () => {
  const stub = new StubProvider();
  const { deps, store } = makeDeps({ provider: stub });
  const res = await askTutor(
    deps,
    makeContext({ learnerMessage: 'I feel really sad and want to hurt myself.' }),
  );
  assert.equal(res.status, 'blocked_safety');
  assert.equal(res.distressDetected, true);
  assert.equal(res.wasBlocked, true);
  assert.ok(res.text.toLowerCase().includes('trusted adult'));
  assert.equal(stub.requests.length, 0);
  assert.equal(store.count(), 1);
});

test('rate limit: the call after the limit is refused with a safe message', async () => {
  const stub = new StubProvider();
  const limiter = new MemoryTutorRateLimiter(1, 60_000, () => FIXED_NOW.getTime());
  const { deps, store } = makeDeps({ provider: stub, limiter });

  const first = await askTutor(deps, makeContext({ requestId: 'req_test_0020' }));
  const second = await askTutor(deps, makeContext({ requestId: 'req_test_0021' }));

  assert.equal(first.status, 'delivered');
  assert.equal(second.status, 'rate_limited');
  assert.equal(stub.requests.length, 1);
  assert.equal(store.count(), 2);
});

test('hints before answers: a hint request for L4 is clamped to L3', async () => {
  const stub = new StubProvider('Set up the relationship with a blank box.');
  const { deps } = makeDeps({ provider: stub });
  const res = await askTutor(deps, makeContext({ intent: 'hint', hintLevel: 4 }));
  assert.equal(res.hintLevel, 3);
  assert.equal(res.status, 'delivered');
  const payload = JSON.parse(stub.requests[0].userPayload) as { hintLevel: number };
  assert.equal(payload.hintLevel, 3);
  assert.equal(stub.requests[0].expectedSchemaId, 'TutorHintV1');
});

test('an explain request may use the L4 worked example', async () => {
  const stub = new StubProvider('In the parallel worked example, 6 × 4 = 24.');
  const { deps } = makeDeps({ provider: stub });
  const res = await askTutor(
    deps,
    makeContext({ intent: 'explain', hintLevel: 4, question: { ...makeContext().question, canonicalAnswer: '24' } }),
  );
  assert.equal(res.hintLevel, 4);
  assert.equal(res.status, 'delivered');
  assert.equal(res.wasBlocked, false);
  assert.equal(stub.requests[0].expectedSchemaId, 'TutorExplainV1');
});

test('a provider error falls back to the static hint and logs a fallback', async () => {
  const stub = new StubProvider('', 'PROVIDER_ERROR');
  const { deps, store } = makeDeps({ provider: stub });
  const res = await askTutor(deps, makeContext());
  assert.equal(res.status, 'fallback');
  assert.equal(res.wasFallback, true);
  assert.equal(res.text, 'Count the equal parts first, then name one part.');
  assert.equal((await store.listExchanges())[0].wasFallback, true);
});

test('an invalid request is refused and logged, with no provider call', async () => {
  const stub = new StubProvider();
  const { deps, store } = makeDeps({ provider: stub });
  const res = await askTutor(deps, makeContext({ hintLevel: 9 as unknown as 1 }));
  assert.equal(res.status, 'refused_invalid');
  assert.equal(stub.requests.length, 0);
  assert.equal(store.count(), 1);
});

test('a log write failure fails closed with a safe refusal', async () => {
  const store = new MemoryTutorStore();
  store.setWritable(false);
  const { deps } = makeDeps({ store });
  const res = await askTutor(deps, makeContext());
  assert.equal(res.status, 'refused_storage');
  assert.ok(res.text.length > 0);
});

test('the deterministic provider returns the fallback hint with no network call', async () => {
  const { DeterministicTutorProvider } = await import('../providers');
  const { deps } = makeDeps({ provider: new DeterministicTutorProvider() });
  const res = await askTutor(deps, makeContext());
  assert.equal(res.status, 'delivered');
  assert.equal(res.text.length > 0, true);
});
