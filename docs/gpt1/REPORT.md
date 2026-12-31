# TASK
TASK-028 - Generator templates with computed answers and kill switches

# PR
#240 (https://github.com/somanig/adaptive-learning-platform/pull/240)

# BRANCH
`agent/gpt1/task-028-generator-templates` (from `main`)

# STATUS
Implemented and pushed. Draft PR #240 is open. Local execution was unavailable because this session could not resolve github.com for a repository clone. GitHub Actions Cloud CI run #1930 was queued at the time of this report; this is not yet verified as passing. Awaiting CI and Freebuff review. No merge or deployment.

# What I did
- Added deterministic, seed-based P6 example templates for all three MOE strands: Number and Algebra, Measurement and Geometry, and Statistics. The templates port the existing whole multiplication/division, rectangle perimeter, and average patterns from `medhora/shared/questionGenerator.ts`.
- Each template computes its own answer from its parameter record. The validation layer recomputes the answer and rejects mismatches, unsafe prompt terms, invalid prompt lengths, invalid seeds and answers outside the allowed numeric range.
- Added duplicate-stem detection through the existing `ContentStore` interface.
- Added a `ContentGeneratorStore` adapter that writes generated content into the review queue as `in_review` and records generated-item metadata in the existing generated-item store.
- Added global and per-objective kill switches. Missing settings default to enabled; stored false settings stop generation. `SharedGeneratorFlagStore` persists flags through `SharedStore`, and `MemoryGeneratorFlagStore` supports tests. Both flag-writing methods require the exact `admin` role.
- Added reporting that marks a generated item as flagged for review.
- Student-facing results omit the answer and set `masteryEligible: false`, so generated practice cannot confirm mastery.
- Added `test:generator` and chained it into `test:unit`.

# Files changed (with line counts)
| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/generator/README.md` | added | Module responsibilities, interfaces, safety and test instructions | 37 | documentation |
| `api/generator/contentAdapter.ts` | added | Adapter from generator store to existing content store | 42 | `api/generator/tests/generator.test.ts` |
| `api/generator/flags.ts` | added | In-memory flag store for tests | 35 | `api/generator/tests/generator.test.ts` |
| `api/generator/index.ts` | added | Public module exports | 12 | imported by consumers |
| `api/generator/ports.ts` | added | Generator and flag store interfaces | 15 | `api/generator/tests/generator.test.ts` |
| `api/generator/random.ts` | added | Deterministic seed-based integer helper | 20 | `api/generator/tests/generator.test.ts` |
| `api/generator/service.ts` | added | Generation, flag checks, duplicate rejection and reporting | 61 | `api/generator/tests/generator.test.ts` |
| `api/generator/sharedFlags.ts` | added | Persistent admin-only flags through SharedStore | 50 | `api/generator/tests/generator.test.ts` |
| `api/generator/sharedFlags.ts` | added | Persistent admin-only flags through SharedStore | 50 | `api/generator/tests/generator.test.ts` |
| `api/generator/templates/measurementGeometry.ts` | added | P6 rectangle perimeter template | 35 | `api/generator/tests/generator.test.ts` |
| `api/generator/templates/numberAlgebra.ts` | added | P6 whole multiplication/division template | 43 | `api/generator/tests/generator.test.ts` |
| `api/generator/templates/statistics.ts` | added | P6 average template | 44 | `api/generator/tests/generator.test.ts` |
| `api/generator/tests/generator.test.ts` | added | Template, validation, duplicate, flag, review and privacy tests | 143 | self |
| `api/generator/types.ts` | added | Candidate, template and student result types | 39 | `api/generator/tests/generator.test.ts` |
| `api/generator/validation.ts` | added | Computed-answer, prompt safety and range validation | 38 | `api/generator/tests/generator.test.ts` |
| `package.json` | changed | Add and chain `test:generator` | 74 | CI unit-test command |

# Checks run
- Reviewed the original `medhora/shared/questionGenerator.ts` implementations for `wholeMulDiv`, `perimeterRect` and `average`; ported these patterns into deterministic templates.
- Reviewed existing `ContentStore`, `GeneratedItem`, `SharedStore` and error interfaces on main.
- Confirmed all added source and test files are below the 500-line target.
- Local `npm run test:generator`: **not run**. A local clone attempt failed because this session could not resolve github.com; no claim of a local pass is made.
- GitHub Actions: **pending** at report time. The CI gate must pass before this task is ready for review.

# Exceptions and packages
- No new packages.
- No migrations, deploy workflow changes, old Worker changes or UI changes.
- No coding-rule exceptions claimed.

# Open questions and risks
- The content adapter performs the duplicate check and subsequent writes through the current ContentStore interface; atomic duplicate protection across concurrent requests depends on the eventual persistent adapter/transaction implementation.
- The generated-item record intentionally stores seed parameters and metadata only, not the answer or learner data. The content review queue entry contains the generated prompt and remains in `in_review`.

# Next step
Wait for the CI gate to pass. Then hand off PR #240 to Buffy/Freebuff for review and merge. Do not merge or deploy from this task branch.
