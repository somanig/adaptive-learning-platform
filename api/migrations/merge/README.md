# api/migrations/merge

Add-only data merge for Phase 3 of `docs/ARCHITECTURE.md`: copy the old MEDHORA `practice_attempts` rows into the unified `attempts` table, and rename the `parent` role in `users` to `guardian`.

## What it owns

- `0001_merge.sql`: add-only SQL. Adds `legacy_*` columns and one unique index to `attempts`, adds `legacy_source` to `sessions`, and creates `merge_run_log` for recorded counts. It never drops or renames an old table or column.
- `attempts.ts`: copies `practice_attempts` rows into `attempts` and `sessions` in batches. Skips rows whose id is already in `attempts`, so a rerun copies nothing. Counts rows before and after and fails on a mismatch.
- `roles.ts`: changes `users.role` from `parent` to `guardian`. Refuses any role outside `student`, `guardian`, `reviewer`, `admin`, `parent`. Gives no mapping for unknown roles.
- `backfill.ts`: one run: schema check, role allowlist check, attempt copy, role rename. The default is a dry run.
- `checks.ts`: schema, role and count checks. `runLog.ts` records before and after counts in `merge_run_log` on an apply run.
- `cli.ts`: `--apply` flag and batch size parsing, plus a Turso client adapter.
- `tests/`: fake SQL client tests. No network and no live database.

## Real schema names

- Old table: `practice_attempts` (`id`, `uid`, `curriculum_id`, `question_json`, `difficulty`, `answer_text`, `outcome`, `created_at`) from `medhora/migrations/0004_practice.sql`.
- New table: `attempts` and `sessions` from `api/practice/migrations/0001_practice.sql`.
- Roles: `users.role` from `medhora/migrations/0001_users_and_profiles.sql` and `docs/ARCHITECTURE.md` sections 5.3 and 8.

## Commands

From the repository root. The default is a dry run:

```sh
npx tsx api/migrations/merge/cli.ts
npx tsx api/migrations/merge/cli.ts --batch-size 250
```

Apply only with the explicit flag:

```sh
npx tsx api/migrations/merge/cli.ts --apply
```

The CLI reads `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. It prints a JSON report with the counts before and after.

## Safety rules

- Never run this against live Turso by hand. Only the deploy path runs migrations, after a backup (rule D2).
- The SQL is add-only. Old tables and columns stay. A later, separate release drops them (rule D1).
- Dry run reads only. It writes nothing, not even a count log.
- Count mismatch fails the run. The role rename does not run if the attempt copy fails.
- Unknown role values refuse the run before any write.
- No learner data, names or emails in code, tests or logs. Tests use made-up ids only.

## How to test

```sh
npm run test:merge
```

The root `test:unit` script also runs `test:merge`, and Cloud CI runs it in the validate job. Open items are in `REPORT.md`.
