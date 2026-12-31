# Generator module

The generator module creates deterministic practice-question drafts from approved templates. It contains one P6 example template for each MOE strand: Number and Algebra, Measurement and Geometry, and Statistics.

## Responsibilities

- Generate reproducible candidates from a non-negative seed.
- Recompute every answer from template parameters and reject mismatches.
- Reject unsafe prompt text, invalid values and duplicate prompts.
- Save generated-item metadata without answers or learner information.
- Add each generated question to the content review queue with status `in_review`.
- Let a learner or reviewer report a generated item; reports mark its generated-item record as flagged.
- Keep generated questions ineligible to confirm mastery.

## Interfaces

- `GeneratorTemplate` defines an approved template, deterministic generation and answer computation.
- `GeneratorStore` checks duplicates, saves generated metadata and flags reports.
- `GeneratorFlagStore` reads global and per-objective switches and allows only an admin to change them. `SharedGeneratorFlagStore` persists these switches through the existing `SharedStore`; `MemoryGeneratorFlagStore` is for isolated tests.
- `ContentGeneratorStore` adapts the existing `ContentStore` public interface. It writes queue entries as generated content with `in_review` status and stores only seed parameters in the generated-item record.

Both switches default to enabled when no setting exists. A stored false value disables generation. Flag writes require the exact `admin` role; other roles are refused. Storage/read errors are not converted into an enabled state.

## Safety and mastery

Only templates marked approved are accepted. Candidate answers must equal the template's computed answer and be within the supported numeric range. Prompt length and banned-term checks run on the server before storage. Duplicate prompts are rejected. The student-facing result deliberately omits the answer and always sets `masteryEligible: false`; generated practice cannot confirm mastery.

## Tests

Run:

```sh
npm run test:generator
```

The tests cover 150 seeds per strand template, computed-answer mismatches, unsafe and out-of-range candidates, duplicates, global and per-objective kill switches, admin-only flag changes, review-queue entry, reporting, and privacy-safe generated-item logs.
