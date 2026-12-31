# TASK-020 — full tutor port report

## Source files read in full or relevant sections

- `src/lib/aiTutor.ts` — full 532-line file, lines 1–532. Ported provider request/response contract, deterministic mock adapter, PII/distress pre-screen, number/fraction/ratio/expression leak pipeline, five-level static fallback ladder, `requestSafeHint` orchestration and provenance fields.
- `tests/runVerification.ts` — tutor assertions at lines 417–481: six answer-leak cases and two safety/PII cases. Their assertions are copied into dedicated `api/tutor/tests/` suites.
- `src/lib/mathEvaluator.ts` — full rational helper implementation used by the original leak guard (`gcd`, `parseRational`, `rationalsEqual`); helper behaviour is ported locally.
- `src/types/domain.ts` — `EvaluatorSpec`, `HintLevel`, `HintLadder`, `PracticeItem` and `AIProvenanceRecord` definitions.
- `docs/AGENT_TASKS.md` — TASK-020 objective, scope, size and done conditions.
- `docs/CODING_RULES.md` — F1–F7, T1–T4, S1–S4, Q1–Q4, D3 and report requirements.
- `docs/ARCHITECTURE.md` — §4.1 tutor responsibility row and §9 AI tutor guardrails/off-flag rule.
- `package.json` and `.github/workflows/cloud-ci.yml` — preserved existing test wiring from PR #234 and verified its exact commands.

## File inventory

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/tutor/ask.ts` | added | One ask(context) orchestration and fail-closed request lifecycle | 125 | ask.test.ts, askSafety.test.ts, askFlag.test.ts, askLogging.test.ts, askProvider.test.ts, providerFailure.test.ts, requestValidation.test.ts |
| `api/tutor/fallbackHints.ts` | added | Five prototype fallback hints and same-level ladder selection | 12 | fallbackHints.test.ts, progressiveHints.test.ts, ask.test.ts |
| `api/tutor/fractionTokens.ts` | added | Numeric fraction and fraction-word extraction | 17 | fractionTokens.test.ts, answerLeakFractions.test.ts, leakGuard.test.ts |
| `api/tutor/index.ts` | added | Public module exports | 15 | module tests |
| `api/tutor/leakGuard.ts` | added | L0–L3 deterministic leak pipeline and stem false-positive guard | 37 | leakGuard.test.ts, answerLeak*.test.ts, outputFilter.test.ts |
| `api/tutor/logger.ts` | added | Metadata-only exchange log construction and append | 14 | logger.test.ts, logPrivacy.test.ts, askLogging.test.ts |
| `api/tutor/memory.ts` | added | In-memory flag reader, rate-limit buckets and metadata log store | 19 | memory.test.ts, flagReader.test.ts, storeContract.test.ts |
| `api/tutor/mockProvider.ts` | added | Deterministic local provider adapter matching prototype response shape | 20 | provider.test.ts, providerAdapter.test.ts, ask.test.ts |
| `api/tutor/numberTokens.ts` | added | Equation, number-word and numeric-literal extraction | 36 | numberTokens.test.ts, answerLeakNumbers.test.ts, answerLeakEquations.test.ts |
| `api/tutor/outputFilter.ts` | added | Output emptiness, 1,200-character, markup and leak filters | 14 | outputFilter.test.ts, outputBounds.test.ts, ask.test.ts |
| `api/tutor/ports.ts` | added | TutorProvider, TutorStore and FlagReader interfaces | 15 | providerContract.test.ts, storeContract.test.ts, flagReader.test.ts, ask.test.ts |
| `api/tutor/privacy.ts` | added | Prompt PII redaction and prompt-size validation | 12 | privacy.test.ts, privacyBoundaries.test.ts, prompt.test.ts, ask.test.ts |
| `api/tutor/prompt.ts` | added | Privacy-safe prompt and TutorHintV1 provider request construction | 15 | prompt.test.ts, privacy.test.ts, askProvider.test.ts |
| `api/tutor/providerContract.ts` | added | Provider capability, request and response validation | 22 | providerContract.test.ts, providerFailure.test.ts |
| `api/tutor/provenance.ts` | added | Prototype v2.0 provenance record construction | 17 | provenance.test.ts, ask.test.ts |
| `api/tutor/rational.ts` | added | Prototype-compatible rational parsing, simplification and comparison | 89 | rational.test.ts, leakGuard.test.ts, answerLeakFractions.test.ts |
| `api/tutor/rateLimit.ts` | added | Rate-limit policy validation and TutorStore adapter | 10 | rateLimit.test.ts, storeContract.test.ts, ask.test.ts |
| `api/tutor/ratioGuard.ts` | added | Equivalent ratio leak detection | 10 | ratioGuard.test.ts, answerLeakRatiosExpressions.test.ts |
| `api/tutor/expressionGuard.ts` | added | Direct algebraic expression leak detection | 8 | expressionGuard.test.ts, answerLeakRatiosExpressions.test.ts |
| `api/tutor/requestSafeHint.ts` | added | Compatibility entry for progressive safe hint requests | 19 | requestSafeHint.test.ts |
| `api/tutor/safety.ts` | added | Upstream safety concern gate | 7 | safety.test.ts, askSafety.test.ts |
| `api/tutor/safetyPreScreen.ts` | added | Prototype distress detection and PII pre-screen | 18 | safety.test.ts, safetyInput.test.ts, askSafety.test.ts |
| `api/tutor/types.ts` | added | Tutor context, provider, result, log and provenance types | 33 | all tutor tests |
| `api/tutor/tests/ask.test.ts` | added | Main flag, provider, guardrail, fallback, logging and provenance flows | 284 | — |
| `api/tutor/tests/askFlag.test.ts` | added | Flag re-read and fail-closed behaviour | 31 | — |
| `api/tutor/tests/askLogging.test.ts` | added | Exactly-once exchange logging and metadata-only rows | 46 | — |
| `api/tutor/tests/askProvider.test.ts` | added | Provider schema, request limits and correlation metadata | 33 | — |
| `api/tutor/tests/askSafety.test.ts` | added | Integrated distress and PII pre-screen paths | 36 | — |
| `api/tutor/tests/answerLeakEdgeCases.test.ts` | added | Blank, unit, currency, stem allowance and L4 edge cases | 40 | — |
| `api/tutor/tests/answerLeakEquations.test.ts` | added | Arithmetic equation result detection | 38 | — |
| `api/tutor/tests/answerLeakFractions.test.ts` | added | Equivalent fractions and fraction-word answer leaks | 40 | — |
| `api/tutor/tests/answerLeakNumbers.test.ts` | added | Numeric and word-number answer leaks | 39 | — |
| `api/tutor/tests/answerLeakRatiosExpressions.test.ts` | added | Equivalent ratio and direct expression leaks | 32 | — |
| `api/tutor/tests/expressionGuard.test.ts` | added | Direct expression comparison and numeric exclusions | 25 | — |
| `api/tutor/tests/fallbackHints.test.ts` | added | All five prototype fallback hints and ladder selection | 51 | — |
| `api/tutor/tests/flagReader.test.ts` | added | Off-by-default in-memory flag contract | 24 | — |
| `api/tutor/tests/fractionTokens.test.ts` | added | Fraction token and word extraction | 46 | — |
| `api/tutor/tests/leakGuard.test.ts` | added | Original runVerification leak assertions ported | 31 | — |
| `api/tutor/tests/logger.test.ts` | added | Log metadata construction and append semantics | 51 | — |
| `api/tutor/tests/logPrivacy.test.ts` | added | No child, answer or prompt fields in log rows | 37 | — |
| `api/tutor/tests/memory.test.ts` | added | In-memory store and flag behaviour | 51 | — |
| `api/tutor/tests/numberTokens.test.ts` | added | Equation, compound word and numeric token extraction | 66 | — |
| `api/tutor/tests/outputBounds.test.ts` | added | Output size and unsafe markup boundaries | 18 | — |
| `api/tutor/tests/outputFilter.test.ts` | added | Output filtering and answer-leak cases | 42 | — |
| `api/tutor/tests/privacy.test.ts` | added | PII sanitization and prompt minimisation | 64 | — |
| `api/tutor/tests/privacyBoundaries.test.ts` | added | PII patterns and prompt length boundary cases | 34 | — |
| `api/tutor/tests/progressiveHints.test.ts` | added | L0–L4 progression and missing-level fallback | 44 | — |
| `api/tutor/tests/prompt.test.ts` | added | Prompt schema, data minimisation and request settings | 51 | — |
| `api/tutor/tests/provider.test.ts` | added | Mock provider deterministic contract | 31 | — |
| `api/tutor/tests/providerAdapter.test.ts` | added | Mock adapter request, response and cancellation behaviour | 33 | — |
| `api/tutor/tests/providerContract.test.ts` | added | Provider capability and input/output validation | 56 | — |
| `api/tutor/tests/providerFailure.test.ts` | added | Timeout, rate-limit, malformed and failed provider responses | 41 | — |
| `api/tutor/tests/provenance.test.ts` | added | Provenance status and metadata cases | 52 | — |
| `api/tutor/tests/rational.test.ts` | added | Rational helper parity cases | 26 | — |
| `api/tutor/tests/rateLimit.test.ts` | added | Rate-limit policy and boundary behaviour | 51 | — |
| `api/tutor/tests/ratioGuard.test.ts` | added | Equivalent ratio detection and exclusions | 34 | — |
| `api/tutor/tests/requestSafeHint.test.ts` | added | Compatibility API, injected dependencies and fallback | 37 | — |
| `api/tutor/tests/requestValidation.test.ts` | added | Server-side request validation and invalid hint levels | 53 | — |
| `api/tutor/tests/safety.test.ts` | added | Original runVerification safety assertions and safety gate | 42 | — |
| `api/tutor/tests/safetyInput.test.ts` | added | Distress and PII pre-screen input behaviour | 32 | — |
| `api/tutor/tests/storeContract.test.ts` | added | Store append/read and rate-bucket isolation | 44 | — |
| `api/tutor/README.md` | added | Module ownership, interfaces, off-by-default rule and test instructions | 36 | — |
| `api/tutor/REPORT.md` | added | File inventory, source review, verification results and open items | 116 | — |
| `package.json` | changed | test:tutor script and test:unit chain | 73 | CI and local script |
| `.github/workflows/cloud-ci.yml` | changed | Tutor test step in Cloud CI | 350 | Cloud CI |

**Tutor module source total:** 584 lines.
**Tutor tests total:** 1786 lines across 38 test files.
**Tutor folder total (including README and this report):** 2522 lines.
**All changed files total (including package.json and CI workflow):** 2945 lines.

## Behaviour ported

- Provider-independent request/response contract, provider capability limits, mock adapter and cancellation handling.
- The prototype's five progressive hint levels and exact level-specific fallback wording; a missing level falls back to that same level.
- PII and distress pre-screen, including email, Singapore NRIC/FIN and phone patterns; prompt builder separately sanitizes question and hint text.
- Deterministic answer leak detection for numeric values, number words, fractions and fraction words, equivalent ratios, arithmetic equation results, and direct algebraic expressions. The question-stem false-positive guard and L4 parallel worked-example exemption are retained.
- Output filtering for empty text, the 1,200-character limit, executable markup and answer leaks.
- Rate limiting through `TutorStore`, flag reads through `FlagReader`, and provider access through `TutorProvider`.
- One metadata-only log append per exchange attempt, with no child data, prompt, answer or caller rate-limit key.
- Prototype v2.0 provenance fields and the `tutor.enabled` off-by-default refusal.

## Checks

- Source review: complete; source and test paths listed above.
- Static dependency review: no Gemini, Firebase, database or network imports under `api/tutor/`.
- Scope review: only `api/tutor/`, root `package.json` scripts and one step in `.github/workflows/cloud-ci.yml` changed. Existing tests and prohibited folders untouched.
- `npm install`: not run locally. The session has no working checkout; `git clone` failed because `github.com` could not be resolved by the execution environment.
- `npx tsc --noEmit`: not run locally for the same no-checkout/network limitation.
- `npm run test:tutor`: not run locally for the same no-checkout/network limitation.
- Pull-request CI: PASS — Cloud CI run #53001106725 on code/test head `0e6e6970c9cc30b25171ca13535fe1b2ed364d5e` and final report-only run #53001783611; both CI gates concluded `success`. Tutor tests: 366 passed, 0 failed; existing TypeScript tests: 154 passed, 0 failed; identity tests: 82 passed, 0 failed; Firestore rules emulator tests: 11 passed, 0 failed. Typecheck, application verification, production build, Cloudflare Worker validation, desktop/mobile smoke tests and Medhora checks passed.

## Exceptions and open items

- No F1–F7, T1–T4, S1–S4, Q1–Q4 or D3 exceptions are intended. Files are split by one responsibility and kept below 500 lines.
- No package was added. Existing `tsx` and TypeScript dependencies run the new suite.
- `tutor.enabled` remains false in the in-memory default. Production activation is not performed by this module and remains blocked pending guardian-consent coverage and review.
- Open: local install/typecheck/test could not be run because GitHub was unreachable from the execution environment; equivalent CI checks passed in runs #53001106725 and #53001783611.
- Open: no merge or deployment was performed.
