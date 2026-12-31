# TASK-016 report

**Branch:** `agent/gpt6/task-016-practice-module`  
**Pull request:** [#225](https://github.com/somanig/adaptive-learning-platform/pull/225) → `main`  
**Rebased onto latest `main`:** `a9a4c6c03eda9b0a7eeae522cb51ddccac2d4d7d`  
**Status:** expanded port committed; local test and latest-head CI verification remain blocked by this execution environment. No merge, migration or deployment was performed.

## Source files read

The following repository files were read for the port, including the full practice-related code paths or the relevant line ranges:

- `docs/AGENT_TASKS.md` — complete TASK-016 scope and size/test requirements.
- `docs/CODING_RULES.md` — file-size, testing and implementation rules.
- `docs/ARCHITECTURE.md` — §4.1 practice responsibility, §5.4 learning activity schema, Phase 3 and §6 learning-engine boundary.
- `docs/MASTER_DEVELOPMENT_ROADMAP.md` — product evidence and privacy guardrails.
- `cloudflare/database.ts` — SQL adapter interface and execution semantics.
- `cloudflare/worker.ts` — answer validation, deterministic evaluation, skip handling, idempotent attempt insert, and hint/worked-solution walkthrough selection. It contains no practice-session start/finish or student-summary endpoint.
- `medhora/worker/index.ts` — next-question handler, answer handler, duplicate-attempt behaviour and `getStudentSummary`.
- `medhora/shared/questionGenerator.ts` — question shape and original `checkAnswer` rules; generator templates were not in TASK-016 scope.
- `medhora/worker/pointsStreak.ts` — points de-duplication and Singapore-time daily streak implementation.
- `medhora/migrations/0004_practice.sql` — legacy practice-attempt schema and indexes.
- `medhora/tests/points-streak.test.ts` — original points and streak regression cases.
- `medhora/tests/practice.test.tsx` — original student practice-flow tests; UI-specific assertions were reviewed but not copied into this plain TypeScript module.
- `medhora/tests/guardian-worker.test.ts` — consent and learner-practice access context.
- `src/lib/mathEvaluator.ts` — deterministic numeric, fraction, ratio, exact-choice and skip evaluator; copied into this module.
- `src/types/domain.ts` — `EvaluatorSpec` contract used by the deterministic evaluator.
- `src/lib/learningSessionValidation.ts` — separate lesson-stage restoration validator; reviewed and not copied because it models UI lesson stages, not the §5.4 practice/check/diagnostic session record.
- `package.json` — existing unit-test script and new practice test wiring.
- `.github/workflows/cloud-ci.yml` — current pull-request CI triggers and gate.

A repository tree inspection found no separate `server/` practice-session service or Cloudflare practice-session test file. The Cloudflare worker has attempt-write logic but no persisted session lifecycle; the MEDHORA worker has practice answer/next and summary logic but no session table lifecycle. Session start/finish is therefore implemented against the required §5.4 schema and the task's three kinds rather than claiming a nonexistent prototype endpoint was copied.

## Ported behaviour

- Session start supports `practice`, `check` and `diagnostic`; start and finish accept injectable clocks. A missing finish timestamp is generated from the clock. A valid timestamp is not rejected based on wall-clock ordering.
- Attempt persistence supports exactly one reviewed-bank or generated item reference, records response/outcome/time/hints, enforces learner and session ownership, and performs idempotent insert/replay checks.
- Skips remain distinct from incorrect answers and do not create misconception events.
- Incorrect answers may create one idempotent misconception event.
- The deterministic evaluator preserves the prototype's exact-choice, numeric, rational/fraction, percentage, ratio, tolerance, equivalent-form, simplified-form and skipped/invalid-format rules.
- Points and streak are ported from MEDHORA: 10 for correct, 4 for incorrect, 0 for skipped; duplicate attempt IDs count once; streak dates use Singapore time and can end today or yesterday.
- Summary returns per-kind session counts, attempt outcome counts, recent attempts, activity dates, objective accuracy, points and streak. All reads are learner scoped.
- No mastery table or mastery write path was added. Mastery remains owned by `api/learning/`.

## Files changed

All module files remain below 500 lines. The following line counts were checked from the current branch contents when this report was prepared.

| File | Lines | Purpose |
|---|---:|---|
| `api/practice/README.md` | 22 | Module ownership, interfaces, boundaries and test command |
| `api/practice/answerChecker.ts` | 64 | MEDHORA comparison and full evaluator adapter |
| `api/practice/attempts.ts` | 105 | Validation, learner-scoped attempt writes, idempotency and misconception events |
| `api/practice/evaluatorTypes.ts` | 13 | Local evaluator contract; no import from prototype source |
| `api/practice/index.ts` | 10 | Public module exports |
| `api/practice/mathEvaluator.ts` | 272 | Port of deterministic mathematical evaluation |
| `api/practice/memory.ts` | 43 | In-memory PracticeStore with defensive copies |
| `api/practice/migrations/0001_practice.sql` | 37 | Add-only sessions, attempts and misconception_events schema |
| `api/practice/pointsStreak.ts` | 74 | Port of points and Singapore-time streak rules |
| `api/practice/ports.ts` | 38 | PracticeStore, AnswerChecker, session, attempt and event types |
| `api/practice/sessions.ts` | 69 | Session start/finish and injectable clock |
| `api/practice/summary.ts` | 127 | Learner summary and objective accuracy |
| `api/practice/tests/answerChecker.test.ts` | 78 | Numeric, fraction, ratio, choice and skip evaluator cases |
| `api/practice/tests/attempts.replay.test.ts` | 91 | Conflicting, cross-learner and generated/bank replay cases |
| `api/practice/tests/attempts.test.ts` | 81 | Attempt writes, idempotency, skip, hints/time and misconception events |
| `api/practice/tests/attempts.validation.test.ts` | 116 | Input validation and replay error cases |
| `api/practice/tests/mathEvaluator.test.ts` | 85 | Rational parsing, equivalence, tolerance, ratio and format cases |
| `api/practice/tests/memory.test.ts` | 89 | Store isolation, defensive copies and atomic idempotency |
| `api/practice/tests/pointsStreak.test.ts` | 68 | Ported points and Singapore streak regression cases |
| `api/practice/tests/practiceLifecycle.test.ts` | 117 | End-to-end practice/check/diagnostic lifecycle and summary cases |
| `api/practice/tests/sessions.test.ts` | 98 | Three kinds, injected clock, historical timestamps and finish idempotency |
| `api/practice/tests/summary.edge.test.ts` | 74 | Activity windows, recent ordering and empty summary |
| `api/practice/tests/summary.test.ts` | 91 | Learner scope, counts, points and objective accuracy |
| `api/practice/REPORT.md` | approximately 100 | This report |
| `package.json` | 69 | `test:practice` script chained into `test:unit` |

The module and root package changes total approximately 2,039 lines, without padding. No dependency was added. No file under `medhora/`, `src/`, `server/`, `cloudflare/`, or the existing root `tests/` directory was modified.

## Checks and current verification

- Scope review: **passed by change inventory** — only `api/practice/` and root `package.json` are changed.
- Forbidden-import review: **passed by source inspection** — no Firestore or Gemini imports in `api/practice/`.
- Per-file size review: **passed** — every module file is below 500 lines.
- Requested local command `npx tsx --test api/practice/tests/*.test.ts`: **not run**. I attempted a fresh shallow clone of the exact branch, but this execution environment cannot resolve `github.com` (DNS failure). There is no local repository checkout available to execute the command against.
- `npm install` and `bun run verify:fast`: **not run** for the same network/checkout limitation.
- Latest-head GitHub Actions Cloud CI: **not yet recorded**. The Actions lookup for the latest PR head returned no run. The earlier run `52980609263` succeeded, including its CI gate, but it tested an earlier SHA and is not evidence for this latest code. A subsequent run on the rebased intermediate head was cancelled during the PR re-open retrigger; this latest commit still needs its own completed green run.
- SQL migration: **not run**, as required.
- Merge/deploy: **not performed**.

## Open verification items

1. Run `npx tsx --test api/practice/tests/*.test.ts` in a checkout of this branch and fix any failures.
2. Ensure Cloud CI is triggered for the latest PR head and confirm the `CI gate` conclusion is green. The existing workflow already has `pull_request`, `push` to main and `workflow_dispatch` triggers; this branch's GitHub API commits have not produced a new PR run in the current environment.
3. Production Turso PracticeStore adapter and route wiring remain outside TASK-016. The module currently provides the interface and in-memory test adapter.

No real learner data, personal information, mastery table, migration execution, merge or deployment was introduced.
