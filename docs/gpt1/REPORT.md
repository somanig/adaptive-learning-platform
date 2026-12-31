TASK: TASK-013
PR: #213
BRANCH: agent/gpt1/task-013-learning-engine
STATUS: in progress

## What I did

- Kept the initial foundation and continued on the same branch and PR.
- Expanded the domain model for objective evidence, mastery states, question eligibility and recommendations.
- Added the `AttemptsReader`, `MasteryStore`, `LearningCatalog` and `LearningQuestionReader` ports.
- Added in-memory attempt/mastery, curriculum and question-reader adapters.
- Added deterministic evidence aggregation, adaptive difficulty, diagnostic selection, recommendation routing and P6 calibrated selection.
- Added a public `api/learning/adaptiveEngine.ts` entry point.
- Added tests for evidence grouping, hint demotion, neutral skips, adaptive difficulty, diagnostic exposure avoidance, recommendation purpose routing, P6 calibration and fail-closed question delivery.
- Added `test:learning` and chained it into `test:unit`, which is invoked by `verify:fast` in Cloud CI.

## Files changed

- api/learning/types.ts
- api/learning/ports.ts
- api/learning/policy.ts
- api/learning/adaptiveSelection.ts
- api/learning/evidence.ts
- api/learning/diagnostics.ts
- api/learning/recommendation.ts
- api/learning/p6CalibratedSelection.ts
- api/learning/mastery.ts
- api/learning/memory.ts
- api/learning/adaptiveEngine.ts
- api/learning/README.md
- api/learning/tests/mastery.test.ts
- api/learning/tests/engine.test.ts
- api/learning/tests/prototypeSelection.test.ts
- api/learning/tests/phase5StudentAccessAndAdaptiveSelection.test.ts
- package.json
- docs/gpt1/REPORT.md

## Checks run

- No local checkout or package runtime was available in this GitHub-only session.
- No local test command or typecheck was run.
- `test:learning` is wired into `test:unit`; `test:unit` is part of the Cloud CI `verify:fast` job.

## Pull request checks

- The current PR head has not yet returned a CI run in the GitHub Actions query.
- The PR remains a draft while the remaining prototype port and test coverage are incomplete.
- No CI result is claimed as passing.

## Open questions and risks

- This is not yet a full port of `src/lib/adaptiveEngine.ts`. The current evidence reducer and recommendation pipeline are narrower implementations and do not preserve every prototype field, transition, criteria threshold, confidence calculation, state-history detail or fallback rule.
- The current `api/learning/p6CalibratedSelection.ts` uses the new generic question-reader port but does not yet preserve the prototype's confidential difficulty metadata lookup and backing-store verification sequence.
- The prototype modules' full dependency graph has not yet been copied or replaced. The module uses a compact local contract rather than the full prototype question repository and curriculum model.
- The full named prototype suites have not all been ported. The current tests cover core behaviours, but do not yet reproduce the Firestore/static-fallback security matrix or the full phase-2 delivery and evidence-provenance assertions.
- The new tests have not been executed. TypeScript and CI compatibility remain unverified.
- No Firestore or Gemini imports were added to `api/learning/`.

## Next step

Continue the full prototype parity port and test migration. Then confirm the Cloud CI run on the latest PR head is green before changing this report to done.
