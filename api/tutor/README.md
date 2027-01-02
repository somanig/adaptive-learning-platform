# api/tutor

Plain TypeScript AI tutor module. Carries out `docs/ARCHITECTURE.md` section 4.1 (the tutor row) and section 9.

The guardrail logic is ported from `src/lib/aiTutor.ts` and its tests in `tests/tutorPromptPrivacy.test.ts` and `tests/runVerification.ts`. The module has no Gemini, Firebase, database-client or network imports, and no `api/shared/` imports. The module is off by default.

## What it owns

- `service.ts`: the one entry `ask(context)`, also reachable as `createTutor(deps).ask(context)`. It checks the flag, the rate limit, the provider, strips personal data, filters the output and logs one line per call.
- `ports.ts`: the four small interfaces (`TutorProvider`, `TutorStore`, `FlagReader`, `TutorRateLimiter`).
- `memory.ts`: in-memory `MemoryTutorStore`, `MemoryFlagReader` and `MemoryTutorRateLimiter` for tests.
- `providers.ts`: `DeterministicTutorProvider`, a zero-cost provider ported from the prototype mock. It makes no network calls.
- `flags.ts`: reads `tutor.enabled` through the injected `FlagReader`. A missing reader, a missing value or a read error means off.
- `safety.ts`: the PII pre-screen (email, NRIC/FIN, phone) and the distress check with a calm message.
- `leakGuard.ts`, `numberExtraction.ts`, `math.ts`: the deterministic L0-L3 answer-leak guard and its helpers, ported from the prototype.
- `hints.ts`: the static hint ladder. Hints come before answers: a `hint` request is clamped to L3, so the final answer is not handed over. Only an `explain` request may use the L4 worked example.
- `prompts.ts`: builds the provider prompt with personal data stripped and without the canonical answer.
- `outputFilter.ts`: runs the leak guard on provider text, removes links and strips echoed personal data.
- `exchangeLog.ts`, `types.ts`: the fixed one-line exchange log shape. It holds no child data: no name, email, age, learner id, message text or answer.
- `validation.ts`: server-side input checks. Every check fails closed.
- `messages.ts`: fixed safe refusal texts.
- `migrations/0001_tutor.sql`: add-only `tutor_exchanges` table. Not run by this task.

## Interfaces

`TutorProvider` has `generate(request)` and returns a status, provider id, model version and optional text. One adapter per AI provider; the module never imports a vendor SDK.

`TutorStore` has `saveExchange(entry)` and `listExchanges()`. One log line is written for every call, including refusals.

`FlagReader` has `isEnabled(key)`. The tutor reads `tutor.enabled`. Off is the default: only a strict `true` turns the tutor on. When the flag is off, every call returns a safe refusal and the provider is not called.

`TutorRateLimiter` has `check(key)`. The key is the pseudonymous `callerKey` from the request; it is never logged. A missing or failing limiter refuses the call.

## Rules

- Flag off, missing flag reader or unreadable flag: safe refusal, no provider call.
- No personal data in prompts. The learner message and question text are redacted before the prompt is built. The canonical answer is never sent to a provider.
- A distress phrase stops the provider call and returns the calm trusted-adult message.
- An answer leak at L0-L3 is blocked and the safe fallback hint is used.
- A missing provider is refused safely.
- Every call is logged exactly once, with no child data.
- A log write failure fails closed with a safe refusal.
- Tests use made-up sample ids and data only.

## Running tests

From the repository root:

```sh
npm run test:tutor
```

or

```sh
npx tsx --test api/tutor/tests/*.test.ts
```

The root `test:unit` script also runs `test:tutor`. The sample exchange shape is in `tests/samples/sample-exchange.json`.
