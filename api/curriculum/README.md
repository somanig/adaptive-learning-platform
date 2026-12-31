# api/curriculum

Plain TypeScript module for the master curriculum tables and the load of the 288 MEDHORA objectives. Carries out `docs/ARCHITECTURE.md` section 5.1 and Phase 3.

The module reads the real MEDHORA curriculum data from `medhora/data/curriculum-*.json` (288 rows) and the pilot's 23 P6 micro-topics from the catalogue and coverage map. It does not edit `api/content/` data files, `medhora/` files or any other module. It has no Firestore or Gemini import.

## What it owns

- `migrations/0001_curriculum.sql`: add-only tables `subjects`, `levels`, `strands`, `objectives` and `legacy_topic_map` from section 5.1. Table and column names are generic: no name assumes `maths` or a P1–P6 range. The subject row `maths` is data, not a table name.
- `source.ts`: reads and validates the seven MEDHORA data files and the expected count of 288.
- `rows.ts`: turns the source rows into the five table shapes. Objective id and code are the MEDHORA `objective_code`; level code is `P<number>`; strand id is `maths-<slug of strand name>`; `syllabus_ref` keeps the MEDHORA notes text.
- `pilotTopicMap.ts`: the 23 pilot topic ids (`sg-math-p6-*` and `sg-math-p6f-*`) mapped to 23 distinct master objectives. An unknown topic is refused.
- `loader.ts`: `loadCurriculum(store)` checks the source count and the map, then upserts the rows and the mappings.
- `load.ts`: checked loader entry point for a database URL. It refuses to run without `TURSO_DATABASE_URL`, takes no arguments, and prints the row counts.
- `ports.ts`, `memory.ts`, `sqlStore.ts`, `errors.ts`: the `CurriculumStore` interface, its in-memory test version, its SQL adapter over a small `SqlClient` port, and safe errors.

The module does not own the older `medhora/migrations/0002_subjects.sql` and `0003_curriculum.sql` layout. Those tables are in the same shared Turso database and need a later data merge.

## Tables

| Table | Columns |
|---|---|
| `subjects` | id, code, name |
| `levels` | id, subject_id, code, sort_order |
| `strands` | id, subject_id, name |
| `objectives` | id, level_id, strand_id, code, title, syllabus_ref |
| `legacy_topic_map` | pilot_topic_id, objective_id |

`legacy_topic_map.pilot_topic_id` is the primary key, so a pilot topic maps at most once.

## Loader and mapper

The loader is idempotent. Every write is `INSERT ... ON CONFLICT(<key>) DO UPDATE`, so a second run gives the same row counts: 1 subject, 6 levels, 3 strands, 288 objectives and 23 legacy topic mappings.

`mapLegacyTopic(pilotTopicId)` returns the mapped objective id and throws `unknown_topic` for any topic that is not one of the 23 known pilot topics. `loadCurriculum` also fails if the map misses a topic, names an unknown topic, or points at an objective that is not one of the 288.

The migration and the loader have **not** been run on live Turso by the task agent. Apply the migration through the normal deploy migration path first, then run the loader only when Gopal approves:

```sh
npx tsx api/curriculum/load.ts
```

## Running tests

From the repository root:

```sh
npm run test:curriculum
```

or

```sh
npx tsx --test api/curriculum/tests/*.test.ts
```

The root `test:unit` script also runs `test:curriculum`.

## Mapping choices

A pilot topic can cover more than one MEDHORA objective. The map holds one primary objective per topic and `REPORT.md` lists the multi-objective topics. Change the map only with a curriculum decision from Gopal.
