# TASK-041 report

## Sources read

- `docs/AGENT_CONTEXT.md`, `docs/CODING_RULES.md` sections 1 to 10.
- `docs/tasks/TASK-036-050.md` TASK-041 block.
- `docs/BACKUP_AND_RESTORE.md`.
- `scripts/tursoMigrations.ts`, `cloudflare/database.ts`.
- `.github/workflows/medhora-deploy.yml`, `.github/workflows/cloudflare-deploy.yml`.

## Files

| File | Change | Purpose | Lines | Tests |
|---|---|---|---|---|
| api/backup/ports.ts | added | Interfaces and 60 minute window | 64 | guard.test.ts, runner.test.ts |
| api/backup/errors.ts | added | Backup guard errors | 20 | guard.test.ts |
| api/backup/guard.ts | added | Fresh restore point check | 63 | guard.test.ts |
| api/backup/runner.ts | added | Migration runner | 73 | runner.test.ts |
| api/backup/discovery.ts | added | Migration file discovery | 38 | none |
| api/backup/memory.ts | added | In-memory clients | 53 | guard.test.ts, runner.test.ts |
| api/backup/index.ts | added | Module exports | 5 | none |
| api/backup/migrations/0001_backup.sql | added | restore_points and schema_migrations tables | 17 | none |
| api/backup/tests/guard.test.ts | added | Guard tests | 53 | self |
| api/backup/tests/runner.test.ts | added | Runner tests | 87 | self |
| scripts/backupGuard.ts | added | CLI guard step | 42 | none |
| scripts/migrationRunner.ts | added | CLI migration runner | 102 | none |

Total api/backup lines: 373 (excluding scripts).

## Mapping choices

- Fresh means created within 60 minutes. The window is exported as
  `FRESH_RESTORE_POINT_WINDOW_MS`.
- Dry run returns a plan and performs no backup, SQL or record.
- Already applied migration files are skipped.

## Checks

- `npx tsc --noEmit`: passed.
- `npm run test:backup`: passed, 11 tests.
- `npm run test:unit`: passed.

## Overlap

- `schema_migrations` already exists in `scripts/tursoMigrations.ts` with columns
  `name`, `checksum`, `applied_at`. This module uses `database_name`,
  `restore_point_id`, `recorded_at`, `migrations_applied`. Reconcile before use
  on a shared database.

## Open items

- The thin SQL adapter in `scripts/` is not covered by automated tests.
- Real Turso backup creation uses a `restore_points` table rather than the Turso
  backup API. Replace with the platform backup command when available.
- Deploy workflow guard step is a check only; owner still approves production
  deploys on the `production` environment.
