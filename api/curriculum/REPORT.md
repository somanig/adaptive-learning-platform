# TASK-025 - Curriculum tables and loader report

## Outcome and scope

Add-only curriculum schema and an idempotent loader for the 288 MEDHORA objectives, plus a mapper for the 23 pilot P6 topics, in `api/curriculum/`. Only `api/curriculum/`, root `package.json` scripts and the TASK-025 board entry changed. No `api/content/` data file, existing `api/` module, `medhora/`, `cloudflare/`, `src/`, `server/` or existing test changed. The migration and the loader were not run anywhere. No merge and no deploy by the agent.

## Source files read

- `docs/AGENT_TASKS.md`, `docs/tasks/TASK-021-035.md` (TASK-025), `docs/AGENT_WORKFLOW.md`, `docs/CODING_RULES.md`, `docs/ARCHITECTURE.md` section 5.1 and Phase 3.
- `medhora/data/curriculum-p1.json`, `curriculum-p2.json`, `curriculum-p3.json`, `curriculum-p4.json`, `curriculum-p5-standard.json`, `curriculum-p5-foundation.json`, `curriculum-p6.json` (288 rows total).
- `medhora/migrations/0002_subjects.sql`, `medhora/migrations/0003_curriculum.sql`, `medhora/scripts/import-curriculum.mjs`.
- `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md` (23 official P6 micro-topics), `src/data/mathTopicCatalog.ts`, `scripts/p6QuestionBankConfig.ts` (`P6_QUESTION_BANK_TEMPLATE_IDS`), `server/services/p6CollaborativeReview.ts` (pilot topic ids `sg-math-p6-*`).
- `api/guardian/` and `api/shared/` patterns: migrations, ports, memory store, README and REPORT; `api/content/` ports and migration; `package.json`; `.github/workflows/cloud-ci.yml`; `scripts/checkRepoSafety.mjs`.

## Ported behaviour

- `source.ts` reads the seven MEDHORA files in the importer's fixed order and checks that there are 288 rows.
- One subject row `maths` (code `maths`, name `Mathematics`), six levels `P1`..`P6`, three strands from `content_strand`, and 288 objectives with the MEDHORA `objective_code` as id and code, `objective_text` as title and `notes` as `syllabus_ref`.
- `pilotTopicMap.ts` maps the 23 canonical pilot topic ids to 23 distinct master objectives and refuses an unknown topic, including object prototype keys.
- `loader.ts` upserts all rows through `CurriculumStore` and validates the source count, the topic list, missing topics and unknown objectives. Every write is an upsert on the table key, so a second run keeps the same row counts.
- `memory.ts` is the in-memory store. `sqlStore.ts` is the SQL adapter over a small `SqlClient` port; every value is a parameter and table names are generic.
- `load.ts` is the checked loader entry point. It refuses to run without `TURSO_DATABASE_URL` or with arguments.

## Mapping choices (one primary objective per pilot topic)

Multi-objective pilot topics map to the objective that matches the first learning focus in the catalogue. The other syllabus items stay reachable through the objective list.

- `sg-math-p6-fraction-divide` maps to `P6-NA-FRAC-1-01`; it also covers `P6-NA-FRAC-1-02`.
- `sg-math-p6-ratio-basics` maps to `P6-NA-RATIO-1-01`; it also covers 1-02 and 1-04.
- `sg-math-p6-ratio-relations` maps to `P6-NA-RATIO-1-05`; it also covers 1-06 and 1-07.
- `sg-math-p6-algebra-simplify` maps to `P6-NA-ALG-1-03`; it also covers 1-04.
- `sg-math-p6-composite-circle` maps to `P6-MG-AREA-1-03`; it also covers 1-02.
- `sg-math-p6-volume-unknown` maps to `P6-MG-AREA-2-01`; it also covers 2-02 to 2-04.
- `sg-math-p6-average` maps to `P6-ST-DATA-1-02`; it also covers 1-01.
- `sg-math-p6f-frac-div` maps to `P6F-NA-FRAC-1-01`; it also covers 1-02.
- `sg-math-p6f-frac-divide` maps to `P6F-NA-FRAC-2-01`; it also covers 2-02.
- `sg-math-p6f-decimal` maps to `P6F-NA-DEC-1-01`; it also covers 1-02 and 1-03.
- `sg-math-p6f-percent` maps to `P6F-NA-PERC-1-01`; it also covers 1-02 to 1-04.
- `sg-math-p6f-triangle-area` maps to `P6F-MG-AREA-1-02`; it also covers 1-01 and 1-03.
- `sg-math-p6f-volume` maps to `P6F-MG-AREA-2-01`; it also covers 2-02 and 2-03.
- `sg-math-p6f-triangle-geometry` maps to `P6F-MG-GEOM-1-01`; it also covers 1-02 and 1-03.

## Changed files and line counts

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/curriculum/migrations/0001_curriculum.sql` | added | Add-only `subjects`, `levels`, `strands`, `objectives`, `legacy_topic_map` | 49 | not executable in tests; SQL text checked in `loader.sql.test.ts` |
| `api/curriculum/ports.ts` | added | `CurriculumStore`, `SqlClient` and row types | 63 | typechecked; used by all tests |
| `api/curriculum/errors.ts` | added | Safe structured errors | 24 | `loader.memory.test.ts`, `pilotTopicMap.test.ts` |
| `api/curriculum/source.ts` | added | Read and validate the 288 MEDHORA rows | 93 | `loader.memory.test.ts`, `pilotTopicMap.test.ts` |
| `api/curriculum/rows.ts` | added | Build the five table shapes | 88 | `loader.memory.test.ts` |
| `api/curriculum/pilotTopicMap.ts` | added | 23 pilot topics to objective ids, unknown topic refusal | 55 | `pilotTopicMap.test.ts`, `loader.memory.test.ts` |
| `api/curriculum/memory.ts` | added | In-memory `CurriculumStore` | 76 | `memory.test.ts`, `loader.memory.test.ts` |
| `api/curriculum/sqlStore.ts` | added | SQL `CurriculumStore` over `SqlClient` | 138 | `loader.sql.test.ts` |
| `api/curriculum/loader.ts` | added | Idempotent loader and map validation | 90 | `loader.memory.test.ts`, `loader.sql.test.ts` |
| `api/curriculum/load.ts` | added | Checked loader script for a database URL | 58 | not run; CLI over the tested loader |
| `api/curriculum/index.ts` | added | Public exports | 8 | typechecked |
| `api/curriculum/README.md` | added | Ownership, tables, loader, mapper, test command | 61 | not a test |
| `api/curriculum/REPORT.md` | added | This report | 92 | not a test |
| `api/curriculum/tests/fakeSql.ts` | added | Recording fake SQL client | 34 | used by `loader.sql.test.ts` |
| `api/curriculum/tests/loader.memory.test.ts` | added | 288 loaded, rerun no-op, 23 mappings, failure cases | 145 | itself |
| `api/curriculum/tests/loader.sql.test.ts` | added | Fake SQL upserts, parameter use, rerun, reads | 90 | itself |
| `api/curriculum/tests/pilotTopicMap.test.ts` | added | 23 unique topics, real repo list match, objectives exist, unknown refuses | 40 | itself |
| `api/curriculum/tests/memory.test.ts` | added | Store upserts, copies, counts | 45 | itself |
| `package.json` | changed | Adds `test:curriculum` and chains it into `test:unit` | 73 | CI runs `test:unit` |
| `docs/AGENT_TASKS.md` | changed | Moves TASK-025 in with Agent `freebuff`, Status `review` and report | 232 | not a test |
| `docs/tasks/TASK-021-035.md` | changed | Removes the moved TASK-025 block | 169 | not a test |

Total in `api/curriculum/`: 1,249 lines across 18 files. No source or test file is above 145 lines.

## Checks and results

- `npm run test:curriculum`: 18 tests passed, 0 failed.
- `npx tsc --noEmit` (`npm run lint`): passed, exit 0 after a local install of the missing `eslint` test dependency.
- `node scripts/checkRepoSafety.mjs` on the staged diff: passed (20 changed files scanned).
- Migration not run. Loader not run on live Turso. No deploy.
- CI gate on the pull request: pending when this report was written; check the pull request.

## New packages

None. D3 not triggered.

## Rule exceptions

None.

## Open items

- `subjects` overlaps the older `medhora/migrations/0002_subjects.sql` table with different columns in the same shared Turso database. One table and one data merge must be chosen before either migration runs on live Turso.
- Section 5.1 has no `pathway` column. The source P6 Standard and P6 Foundation objectives are kept apart by their code prefixes (`P6-` and `P6F-`). Gopal may want a pathway column later.
- A pilot topic that spans several MEDHORA objectives maps to one primary objective. Gopal should confirm the 23 choices above before any pilot question is attached to an objective.
- The Turso adapter for `CurriculumStore` and the HTTP routes are later integration work.
