# Question Bank Runtime Layout

## Target layout

| Data | Location | Browser-visible? | Purpose |
|---|---|---:|---|
| Official/public objective metadata | `src/data/curriculumCatalog.ts` | Yes | Lightweight learner-facing curriculum |
| Generated P6 Standard objective metadata | `src/data/generatedP6Objectives.ts` | Yes | Eight lightweight objective records; no question arrays |
| Static verified legacy public questions | `src/data/curriculumCatalog.ts` | Yes | Small 43-record offline fallback |
| Generated P6 public question records | `server/data/generatedP6QuestionBank.public.json` | No | 6,400 student-safe records served through server API |
| Generated P6 confidential evaluator records | `server/data/generatedP6QuestionBank.private.json` | No | Canonical answers, accepted equivalents, evaluator specs, confidential hints and solutions |

The generator is `scripts/generate-p6-question-bank.ts`; the explicit command is `bun run question-bank:generate-p6`. It writes the large public and confidential P6 question arrays under `server/data/`. Client policy no longer imports the 6,400-question array. Server static fallback imports the public and confidential arrays directly from server data. Server curriculum uses only the lightweight generated objective metadata.

## Measured build impact

Cloud CI build before this change:

- Frontend JS: 18,643.40 kB uncompressed / 1,050.42 kB gzip.
- Bundled server entrypoint: 34.9 MB.

Cloud CI build after moving the public P6 bank server-side:

- Frontend JS: 1,689.84 kB uncompressed / 422.43 kB gzip.
- Bundled server entrypoint: 34.9 MB.

The frontend JavaScript bundle is approximately **90.9% smaller uncompressed** and **59.8% smaller gzip**. The public and confidential question arrays are now JSON files loaded at server runtime, not TypeScript imports. The server JavaScript bundle size after this JSON change is pending exact-head CI measurement; Phase 2.1 now enforces that `server.js` remains below 8 MiB and does not embed generated question data. The JSON files must be packaged alongside `server.js` in any deployment. Phase 2.1 tests enforce an 8 MiB client-JS ceiling and verify every generated P6 question ID is absent from the browser bundle.

## Isolation and completeness tests

`tests/phase21SecurityIsolation.test.ts` verifies:

1. Client fallback contains only the 43-record small safe catalog.
2. All 6,400 generated P6 public questions remain in the server fallback.
3. All 6,400 generated P6 records pass `isQuestionEligibleForStudentDelivery`.
4. No generated P6 question ID enters built browser JavaScript.
5. Built client assets contain no confidential answer/evaluator/option correctness/L4 fields.
6. The client curriculum retains all eight generated P6 objective metadata records.

## Generation lifecycle

`.github/workflows/generate-p6-runtime-bank.yml` is triggered when the P6 generator or P6 draft inputs change (and is available for manual dispatch). It validates P5/P6 draft scope, generates the three runtime/objective artifacts, and commits them to the target branch.

Until generated server-only artifacts have been committed by that workflow and a clean-checkout build is verified, the generator remains in the normal package scripts as a temporary safety measure. The follow-up step is to remove the generator pre-run from `dev`, `build`, `lint`, and `test`, retaining only the explicit generation command. This is not yet complete.
