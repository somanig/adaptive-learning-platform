import assert from "node:assert/strict";
import test from "node:test";
import { createTutorService } from "../ask";
import { InMemoryFlagReader, InMemoryTutorStore } from "../memory";
import { MockTutorProvider } from "../mockProvider";
import type { TutorContext } from "../types";

function makeContext(overrides: Partial<TutorContext> = {}): TutorContext {
  return {
    taskVersionId: "sample-task-v1",
    prompt: "Share 12 counters equally among 3 groups.",
    hintLevel: 1,
    hintLadder: {
      0: "Underline the quantity the question asks for.",
      1: "Think about equal groups.",
      2: "Draw three equal groups.",
      3: "Use a blank box for the unknown.",
      4: "Review a parallel worked example.",
    },
    canonicalAnswer: "4",
    rateLimitKey: "opaque-rate-key",
    ...overrides,
  };
}

function makeService(options: {
  enabled?: boolean;
  provider?: MockTutorProvider;
  store?: InMemoryTutorStore;
  now?: () => number;
} = {}) {
  let id = 0;
  let clock = 1000;
  const store = options.store ?? new InMemoryTutorStore();
  const provider = options.provider ?? new MockTutorProvider();
  const service = createTutorService({
    flags: new InMemoryFlagReader(options.enabled ?? false),
    store,
    provider,
    now: options.now ?? (() => clock++),
    createId: () => `exchange-${++id}`,
  });
  return { service, store, provider };
}

test("flag off refuses every call and never invokes provider", async () => {
  const harness = makeService();
  for (let call = 0; call < 3; call += 1) {
    const result = await harness.service.ask(makeContext());
    assert.equal(result.ok, false);
    assert.equal(result.outcome, "refused");
    assert.match(result.text, /not available/i);
  }
  assert.equal(harness.provider.requests.length, 0);
  assert.equal((await harness.store.readLogs()).length, 3);
});

test("missing provider is refused even when the feature flag is on", async () => {
  const store = new InMemoryTutorStore();
  const service = createTutorService({
    flags: new InMemoryFlagReader(true),
    store,
    createId: () => "missing-provider",
    now: () => 1000,
  });
  const result = await service.ask(makeContext());
  assert.equal(result.ok, false);
  assert.equal(result.outcome, "refused");
  assert.equal((await store.readLogs()).length, 1);
});

test("flag reader failure fails closed and writes one log", async () => {
  const store = new InMemoryTutorStore();
  const service = createTutorService({
    flags: { isEnabled: async () => { throw new Error("flag store unavailable"); } },
    store,
    provider: new MockTutorProvider(),
    createId: () => "flag-error",
    now: () => 1000,
  });
  const result = await service.ask(makeContext());
  assert.equal(result.outcome, "refused");
  assert.equal((await store.readLogs()).length, 1);
});

test("enabled tutor sends a selected hint and returns provider output", async () => {
  const provider = new MockTutorProvider(() => "Draw three equal groups before calculating.");
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext());
  assert.equal(result.ok, true);
  assert.equal(result.outcome, "delivered");
  assert.equal(result.hintLevel, 1);
  assert.equal(result.text, "Draw three equal groups before calculating.");
  assert.equal(provider.requests.length, 1);
});

test("provider receives the hint ladder level and not the canonical answer", async () => {
  const provider = new MockTutorProvider((request) => {
    assert.match(request.userPayload, /Think about equal groups/);
    assert.equal(request.userPayload.includes("canonicalAnswer"), false);
    assert.equal(request.userPayload.includes('"4"'), false);
    return "Think about the groups before calculating.";
  });
  const harness = makeService({ enabled: true, provider });
  await harness.service.ask(makeContext());
  assert.equal(provider.requests.length, 1);
});

test("personal data is stripped before the provider receives the prompt", async () => {
  const provider = new MockTutorProvider((request) => {
    assert.equal(request.userPayload.includes("kid@example.test"), false);
    assert.equal(request.userPayload.includes("S1234567A"), false);
    assert.equal(request.userPayload.includes("9123 4567"), false);
    return "Draw equal groups and compare them.";
  });
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext({
    prompt: "Use 12 counters. Email kid@example.test, ID S1234567A, phone +65 9123 4567.",
  }));
  assert.equal(result.outcome, "delivered");
  assert.equal(result.provenance.validationOutcome, "PII_REDACTED_PASS");
});

test("answer leak is blocked and replaced with the level-specific fallback", async () => {
  const provider = new MockTutorProvider(() => "The answer is 4.");
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext({ hintLevel: 2 }));
  assert.equal(result.ok, false);
  assert.equal(result.outcome, "blocked_answer_leak");
  assert.equal(result.fallback, true);
  assert.equal(result.text, "Write down what you already know first, then plan the single next step before calculating.");
  assert.notEqual(result.text, "The answer is 4.");
  assert.equal(result.provenance.status, "BLOCKED_ANSWER_LEAK");
});

test("every exchange is logged exactly once with metadata only", async () => {
  const harness = makeService({ enabled: true });
  await harness.service.ask(makeContext());
  await harness.service.ask(makeContext({ taskVersionId: "sample-task-v2" }));
  const entries = await harness.store.readLogs();
  assert.equal(entries.length, 2);
  assert.equal(entries[0].exchangeId, "exchange-1");
  assert.equal(entries[1].exchangeId, "exchange-2");
  assert.equal("taskVersionId" in entries[0], false);
  assert.equal("rateLimitKey" in entries[0], false);
  assert.equal("prompt" in entries[0], false);
  assert.equal("canonicalAnswer" in entries[0], false);
  assert.equal("childId" in entries[0], false);
});

test("rate limit refusal is logged exactly once per refused exchange", async () => {
  const harness = makeService({ enabled: true });
  for (let call = 0; call < 9; call += 1) {
    await harness.service.ask(makeContext());
  }
  const entries = await harness.store.readLogs();
  assert.equal(entries.length, 9);
  assert.equal(entries[8].outcome, "rate_limited");
  assert.equal(harness.provider.requests.length, 8);
});

test("safety concern pauses tutoring before provider invocation", async () => {
  const harness = makeService({ enabled: true });
  const result = await harness.service.ask(makeContext({ safetyConcern: true }));
  assert.equal(result.outcome, "blocked_safety");
  assert.match(result.text, /trusted adult/i);
  assert.equal(harness.provider.requests.length, 0);
  assert.equal((await harness.store.readLogs()).length, 1);
});

test("provider exception returns a generic safe fallback", async () => {
  const provider = new MockTutorProvider(() => {
    throw new Error("provider secret details");
  });
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext());
  assert.equal(result.outcome, "provider_error");
  assert.equal(result.text.includes("provider secret details"), false);
  assert.equal(result.fallback, true);
  assert.equal((await harness.store.readLogs()).length, 1);
});

test("provider timeout status uses a static hint fallback", async () => {
  const provider = new MockTutorProvider();
  provider.generate = async () => ({
    status: "TIMEOUT",
    providerId: "mock_adapter",
    modelVersion: "timeout-fixture",
    latencyMs: 8000,
  });
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext({ hintLevel: 0 }));
  assert.equal(result.outcome, "fallback");
  assert.equal(result.fallback, true);
  assert.match(result.text, /underline the key quantity/i);
});

test("invalid empty prompt is refused before provider invocation", async () => {
  const harness = makeService({ enabled: true });
  const result = await harness.service.ask(makeContext({ prompt: " " }));
  assert.equal(result.outcome, "refused");
  assert.equal(harness.provider.requests.length, 0);
});

test("invalid missing task identifier is refused before provider invocation", async () => {
  const harness = makeService({ enabled: true });
  const result = await harness.service.ask(makeContext({ taskVersionId: " " }));
  assert.equal(result.outcome, "refused");
  assert.equal(harness.provider.requests.length, 0);
});

test("invalid rate limit key is refused before provider invocation", async () => {
  const harness = makeService({ enabled: true });
  const result = await harness.service.ask(makeContext({ rateLimitKey: " " }));
  assert.equal(result.outcome, "refused");
  assert.equal(harness.provider.requests.length, 0);
});

test("provider output above maximum length is replaced with safe fallback", async () => {
  const provider = new MockTutorProvider(() => "x".repeat(1201));
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext());
  assert.equal(result.outcome, "fallback");
  assert.equal(result.fallback, true);
  assert.notEqual(result.text.length, 1201);
});

test("provider markup is rejected and never returned", async () => {
  const provider = new MockTutorProvider(() => "<script>steal()</script>");
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext());
  assert.equal(result.outcome, "fallback");
  assert.equal(result.text.includes("<script>"), false);
});

test("authored hint ladder fallback is used when requested level is absent", async () => {
  const provider = new MockTutorProvider((request) => {
    assert.match(request.userPayload, /visual model/i);
    return "Look for equal parts in the picture.";
  });
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext({ hintLevel: 1, hintLadder: { 0: "Only level zero exists." } }));
  assert.equal(result.outcome, "delivered");
  assert.equal(result.fallback, true);
});

test("level four permits parallel solved example while lower levels block answer", async () => {
  const provider = new MockTutorProvider(() => "A parallel example is 6 × 4 = 24.");
  const harness = makeService({ enabled: true, provider });
  const result = await harness.service.ask(makeContext({ hintLevel: 4 }));
  assert.equal(result.outcome, "delivered");
  assert.equal(result.text, "A parallel example is 6 × 4 = 24.");
});

test("provenance includes correlation, idempotency and recommendation metadata", async () => {
  const harness = makeService({ enabled: true });
  const result = await harness.service.ask(makeContext({
    recommendationId: "sample-recommendation",
    recommendationRuleId: "sample-rule",
  }));
  assert.equal(result.provenance.correlationId, result.exchangeId);
  assert.match(result.provenance.idempotencyKey, /sample-task-v1/);
  assert.equal(result.provenance.recommendationId, "sample-recommendation");
  assert.equal(result.provenance.recommendationRuleId, "sample-rule");
});

test("log failure fails the response closed without exposing the store error", async () => {
  const provider = new MockTutorProvider();
  const service = createTutorService({
    flags: new InMemoryFlagReader(true),
    provider,
    store: {
      consumeRateLimit: async () => true,
      appendLog: async () => { throw new Error("database detail"); },
      readLogs: async () => [],
    },
    now: () => 1000,
    createId: () => "log-failure",
  });
  const result = await service.ask(makeContext());
  assert.equal(result.ok, false);
  assert.equal(result.outcome, "refused");
  assert.equal(result.text.includes("database detail"), false);
});
