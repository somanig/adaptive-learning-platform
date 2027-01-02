# TASK-020 tutor module report

## Source files read

| Source | Lines | Content reviewed |
|---|---:|---|
| `src/lib/aiTutor.ts` | 531 | Provider port contract, deterministic mock adapter, PII pre-screen and distress check, L0-L3 answer-leak guard, static fallback hints, hint request flow. |
| `tests/tutorPromptPrivacy.test.ts` | 32 | Pre-screen tests for synthetic email, ID and phone redaction and the distress stop. |
| `tests/runVerification.ts` (tutor sections) | ~80 | Six leak-guard cases and two safety pre-screen cases. |
| `docs/ARCHITECTURE.md` sections 4.1 and 9 | — | Tutor row and tutor rules: one ask(context), hints before answers, no personal data, output filtering, exchange logging, flag off by default. |
| `src/lib/mathEvaluator.ts` (rational helpers) | ~110 | `gcd`, `simplifyRational`, `parseRational`, `rationalsEqual`, ported so `api/tutor/` does not import `src/`. |

PR #234 was closed and was not read or merged. The module was built fresh from the task block.

## Files added

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/tutor/types.ts` | added | Shared types, response and exchange log shapes. | 66 | `tests/ask.test.ts`, `tests/sampleShape.test.ts` |
| `api/tutor/ports.ts` | added | `TutorProvider`, `TutorStore`, `FlagReader`, `TutorRateLimiter` ports. | 60 | `tests/ask.test.ts` (ports used through in-memory versions) |
| `api/tutor/memory.ts` | added | In-memory store, flag reader and rate limiter for tests. | 102 | `tests/ask.test.ts` |
| `api/tutor/providers.ts` | added | Deterministic zero-cost provider, ported from the prototype mock. | 42 | `tests/ask.test.ts` |
| `api/tutor/flags.ts` | added | Reads `tutor.enabled` through `FlagReader`; fails closed to off. | 15 | `tests/ask.test.ts` |
| `api/tutor/safety.ts` | added | PII pre-screen and distress check. | 68 | `tests/safetyPreScreen.test.ts` |
| `api/tutor/math.ts` | added | Rational helpers, ported from `mathEvaluator.ts`. | 89 | `tests/leakGuard.test.ts` |
| `api/tutor/numberExtraction.ts` | added | Number, word-number and fraction extraction. | 140 | `tests/leakGuard.test.ts` |
| `api/tutor/leakGuard.ts` | added | L0-L3 answer-leak guard. | 138 | `tests/leakGuard.test.ts` |
| `api/tutor/hints.ts` | added | Static fallback hints and hint ladder lookup. | 25 | `tests/ask.test.ts` |
| `api/tutor/prompts.ts` | added | Prompt builder with PII stripped and no canonical answer. | 59 | `tests/ask.test.ts` |
| `api/tutor/outputFilter.ts` | added | Leak block, link removal and PII strip on provider text. | 56 | `tests/leakGuard.test.ts`, `tests/ask.test.ts` |
| `api/tutor/exchangeLog.ts` | added | Fixed one-line exchange log shape with no child data. | 26 | `tests/ask.test.ts`, `tests/sampleShape.test.ts` |
| `api/tutor/messages.ts` | added | Fixed safe refusal texts. | 12 | `tests/ask.test.ts` |
| `api/tutor/validation.ts` | added | Server-side input checks and hint-level clamp. | 93 | `tests/ask.test.ts` |
| `api/tutor/service.ts` | added | The `ask(context)` entry and `createTutor`. | 258 | `tests/ask.test.ts`, `tests/sampleShape.test.ts` |
| `api/tutor/index.ts` | added | Public exports. | 16 | all tutor tests |
| `api/tutor/migrations/0001_tutor.sql` | added | Add-only `tutor_exchanges` table. Not run anywhere. | 21 | none (schema only) |
| `api/tutor/README.md` | added | Module ownership, ports, off-by-default rule, test command. | 59 | none (docs) |
| `api/tutor/REPORT.md` | added | This report. | — | none (docs) |
| `api/tutor/tests/safetyPreScreen.test.ts` | added | Ported pre-screen tests plus two extra cases. | 58 | self |
| `api/tutor/tests/leakGuard.test.ts` | added | Ported leak-guard cases plus ratio, expression and output filter cases. | 93 | self |
| `api/tutor/tests/ask.test.ts` | added | Flag off, PII strip, leak block, log once, missing provider, limits and hint rules. | 309 | self |
| `api/tutor/tests/sampleShape.test.ts` | added | Response and log shape against the sample exchange file. | 63 | self |
| `api/tutor/tests/samples/sample-exchange.json` | added | Made-up sample exchange. | 46 | `tests/sampleShape.test.ts` |
| `package.json` | changed | Added `test:tutor` and chained it into `test:unit`. | +2/-1 | CI `verify:fast` runs `test:unit` |

Module total: 1,914 lines including this report. No file is over 500 lines.

## Rate limit per tutor call

| Call | Limiter | Limit | Key | On limit |
|---|---|---|---|---|
| `ask(context)` | `TutorRateLimiter.check(key)` | One bucket, 10 calls per 60 seconds per caller (in-memory default in `MemoryTutorRateLimiter`; the injected limiter sets the live limit) | Pseudonymous `callerKey` (never logged) | Safe refusal, status `rate_limited`, one log line, no provider call |

A missing or failing limiter refuses the call, so the default is closed.

## Checks run

| Check | Result |
|---|---|
| `npm run test:tutor` | 31 tests pass, 0 fail |
| `npx tsc --noEmit` | 0 errors (eslint installed with `--no-save` as `docs/AGENT_CONTEXT.md` says) |
| `npm run test:unit` | 0 (all suites pass) |
| `npm run build:worker` | 0 (wrangler dry run) |

No new package was added to `package.json`. No deploy, no merge, no migration run.

## Open items

- `api/tutor/` is not wired to a Worker route, the front end, a consent check or a real provider adapter. TASK-050 owns the app wiring; a provider adapter needs a separate task and a cost review.
- `tutor_exchanges` migration is add-only and unrun. A Turso adapter for `TutorStore` is not part of this task.
- The leak guard, pre-screen patterns and static hints are ported from the prototype as they are. Review them again before the flag is turned on for real children.
