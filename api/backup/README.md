# api/backup

Backup guard and migration runner for safe deploys. A deploy or migration refuses
to run without a fresh Turso restore point. The restore point is recorded in
`schema_migrations` after a successful run.

## What it owns

- Restore point freshness check (`guard.ts`), with a 60 minute window.
- Migration runner (`runner.ts`) that calls the guard first, applies ordered SQL
  files, and records the restore point.
- SQL file discovery (`discovery.ts`) for `api/*/migrations/` and
  `medhora/migrations/`.
- In-memory clients for tests (`memory.ts`).

## Ports

- `BackupClient`: creates a restore point.
- `MigrationClient`: backup plus migration table, apply and record methods.
- `MigrationFile`, `RestorePoint`, `RestorePointRecord`.

## Rules

- No network or database connection in tests. Tests use the in-memory clients.
- No Firestore, Firebase or Gemini imports.
- Migrations are add-only and are never run by this task.
- Dry run changes nothing: no backup, no SQL, no record.

## Commands

```sh
npm run test:backup
npx tsx scripts/backupGuard.ts
npx tsx scripts/migrationRunner.ts --dry-run
```
