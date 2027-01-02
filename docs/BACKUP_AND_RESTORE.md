# Backup and restore

This guide explains the backup and restore drill for the live database. The live database is the shared MEDHORA and pilot database, `adaptive-p6-pilot`, hosted on Turso (libSQL). See [One database](DATABASE.md).

The drill proves that a full backup exists and that it restores to the same tables and row counts. It does not change learner data.

The drill now also proves four more things (TASK-067):

- the backup guard runs first and refuses a missing or stale restore point;
- the rows at each end of every table are the same in the copy as in the backup, not just the row counts;
- the restore point recorded by the guard survives into the copy;
- the drill refuses to restore into the live database before it writes the copy.

The result of the last run in this repository is in [Backup and restore drill report](BACKUP_RESTORE_DRILL.md).

## 1. What is backed up

The backup reads the live database with a read-only client and writes two local files:

- A dump file (`<name>-<date>.dump.json`). It holds the schema and all rows of every table.
- A manifest file (`<name>-<date>.manifest.json`). It holds:
  - the backup date;
  - the source database name (no token and no URL with secrets);
  - the table list with a row count for each table;
  - the SHA-256 hash of the dump file.

The dump holds real learner data from the live database. Treat it as private data.

## 2. Where backups must be stored

- Store backups in a private place only, such as an owner-controlled private folder or a private storage location.
- Never put a dump, a manifest or a backup folder in this public repository.
- Never upload a dump as a workflow artifact or attach it to an issue, chat or pull request.
- Never print or paste learner rows, tokens or database URLs with tokens in logs, reports or chat.
- The repository `.gitignore` ignores common dump, backup and database file patterns, but this is a second line of defence only. Check before you commit.

## 3. Run the drill

The drill runs the backup guard, takes a backup into a temporary folder, restores it into a fresh local copy, compares the table list, the row counts and the spot rows with the manifest, prints a short summary, writes the same summary as a report, and deletes the temporary dump and copy. It exits non-zero on any mismatch.

The guard writes one row into `restore_points`. That row is backup metadata. The drill refuses a remote database unless `--confirm-live-guard` is passed, so an operator has to agree to that write.

A local drill on synthetic data needs no token at all:

```bash
cd medhora
npm install
npm run drill:fixture -- --out /tmp/medhora-drill/source.db
TURSO_DATABASE_URL=file:/tmp/medhora-drill/source.db \
  npm run backup:drill -- --out /tmp/medhora-drill/work --report /tmp/medhora-drill/report.md
```

You need `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the environment. Never write their values in a file, a command shown to others, or logs.

```bash
cd medhora
npm install
TURSO_DATABASE_URL=<url> TURSO_AUTH_TOKEN=<token> npm run backup:drill -- --out /tmp/medhora-drill
```

Use a folder outside the repository for `--out`.

The summary shows only the pass or fail result, the table count, row counts per table, the dump SHA-256 hash and whether the temporary files were deleted. It never shows rows.

### Run the drill from GitHub Actions

Use the manual workflow `Database Backup and Restore Drill` (`.github/workflows/database-backup-restore-drill.yml`). It runs against the live database with the existing repository secrets `TURSO_DATABASE_URL` (variable) and `TURSO_AUTH_TOKEN` (secret). It runs the guard, prints only the summary and the report, uploads no dump, and deletes the temporary files at the end of the job.

The workflow is manual only (`workflow_dispatch`). Only the repository owner (or Pooja, once the owner asks for it) should start it.

## 4. Take a backup on its own

```bash
cd medhora
TURSO_DATABASE_URL=<url> TURSO_AUTH_TOKEN=<token> npm run backup:database -- --out <private-folder-outside-repo>
```

Keep the dump and manifest together in the private folder.

## 5. Restore a dump into a local copy

```bash
cd medhora
npm run restore:database -- --dump <dump-file> --manifest <manifest-file> --target <new-local-file.db>
```

- The default target is a fresh local copy in the system temporary folder.
- The script refuses to restore into a database that looks like the live database, unless you pass `--allow-live`.
- The script checks the dump hash against the manifest, restores the schema and rows, then compares the table list and row counts with the manifest. It prints `PASS` or `FAIL` and exits non-zero on a mismatch.
- The target must be an empty or new local database.

## 6. Ask the owner for a live restore

Only the repository owner authorises a live restore. Do not restore over the live database yourself.

To ask for a live restore:

1. Stop release and write work on the live system.
2. Send the owner a short message that says:
   - what is wrong and when it started;
   - which backup you want to use (date, database name and SHA-256 hash only);
   - what data will be lost or changed by the restore;
   - who will check the live site after the restore.
3. Wait for the owner to approve in writing and to name an approval reference.
4. The owner runs the restore with a reviewed command, `--allow-live` and a verified backup. Record the approval reference and the result without learner rows or secrets.
5. After the restore, check the live health endpoint and the table row counts against the manifest.

Never restore over the live database without a verified backup and owner approval. See [Developer handover](HANDOVER.md) section 9.

## 7. Tests

Automated tests use synthetic data only. They build a small local SQLite database, run the backup, restore it into a second local copy, check that every table and row is the same, and check that a changed manifest row count makes the compare fail. Run them with the unit tests:

```bash
npm run test:unit
```

## 8. Rollback runbook

This runbook matches the backup, restore and rollback scripts on `main`. It covers the two different failures: a bad Worker deploy and bad or missing database data. Only the repository owner (Gopal) approves a live rollback or a live restore, in writing, with an approval reference. Agents never approve, dispatch, deploy or restore live data.

### 8.1 Decide what to roll back

**Roll back the Worker code** when the deploy is the problem: smoke tests fail after a deploy, `GET /api/health` has `ok: false` or `build` does not match the approved `main` commit, or server errors rise right after a deploy. A Worker rollback changes code only. It does not change Turso data, migrations, attempts, progress or releases.

**Restore the database** only when the data itself is wrong: a bad migration damaged rows, rows were deleted or changed by mistake, or a write bug corrupted records. Do not roll back the Worker to hide wrong data. Stop write work first. Take and verify a fresh backup. Restore into a scratch copy first and compare with the manifest. A live restore needs owner approval and a verified backup; never run `--allow-live` without it.

### 8.2 Owner approval

- The repository owner (Gopal) approves the rollback or restore in writing and gives an approval reference.
- The operator records the approval reference, the script result and the table counts. Never record learner rows, tokens or URLs with tokens.
- A Worker rollback uses `ROLLBACK_APPROVAL_REFERENCE`. A live database restore additionally needs the owner to run or directly approve the `--allow-live` command.

### 8.3 Roll back the Worker

Dry run against a made-up deployment list (safe, no changes). Run on 2026-12-31 with the scratch file `/tmp/task049-scratch/deployments.json`:

```bash
ROLLBACK_APPROVAL_REFERENCE=task-049-synthetic-dry-run \
npx tsx scripts/rollback-cloudflare-worker.ts --deployments /tmp/task049-scratch/deployments.json
```

Result: exit 0. The plan had `dry_run: true`, selected `ver-old` from `ver-new` and printed the Wrangler rollback command. It changed nothing.

Dry run against the live deployment list. **Not run** by this task: it needs owner approval, Cloudflare credentials and the ignored `wrangler.local.jsonc`.

```bash
ROLLBACK_APPROVAL_REFERENCE=<owner-approval-reference> \
bunx tsx scripts/rollback-cloudflare-worker.ts --config wrangler.local.jsonc
```

Execute the rollback. **Not run** by this task. Owner-approved only.

```bash
ROLLBACK_APPROVAL_REFERENCE=<owner-approval-reference> \
bunx tsx scripts/rollback-cloudflare-worker.ts --config wrangler.local.jsonc --execute
```

Check it worked. **Not run** by this task: live checks run after an approved rollback.

```bash
DEPLOYMENT_COMMIT=<previous-40-character-commit> node scripts/verify-cloudflare-deployment.mjs
curl -fsS https://adaptive-p6-pilot.gksomani.workers.dev/api/health
```

Pass when the smoke test prints `"smoke": "passed"`, and `/api/health` shows `ok: true`, `database: "ok"` and `build` equal to the previous commit. The script `scripts/verify-cloudflare-deployment.mjs` is read-only. See `docs/OPERATIONS_RUNBOOK.md` section 2 for the full Worker rollback steps.

### 8.4 Restore the database

These commands use `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from the environment only. Never put their values in a file, command shown to others, report or log.

On a scratch copy only (synthetic local database, no live Turso). Run on 2026-12-31:

```bash
cd medhora
TURSO_DATABASE_URL=file:/tmp/task049-scratch/source.db TURSO_AUTH_TOKEN= \
  node scripts/backup-database.mjs --out /tmp/task049-scratch/backup
TURSO_DATABASE_URL=file:/tmp/task049-scratch/source.db TURSO_AUTH_TOKEN= \
  node scripts/restore-database.mjs \
  --dump /tmp/task049-scratch/backup/source-20261231T221544Z.dump.json \
  --manifest /tmp/task049-scratch/backup/source-20261231T221544Z.manifest.json \
  --target /tmp/task049-scratch/restored.db
TURSO_DATABASE_URL=file:/tmp/task049-scratch/source.db TURSO_AUTH_TOKEN= \
  node scripts/backup-restore-drill.mjs --out /tmp/task049-scratch/drill
```

Results from that scratch run:

- Backup: exit 0. `Database: source`, `Tables: 2`, `Total rows: 3`, SHA-256 `a8dfc624c9f4a7bfeb98597f58f1ebddde501df62b3f448bb02988e944941152`.
- Restore into `file:/tmp/task049-scratch/restored.db`: exit 0. `synthetic_counts: expected 1, actual 1`, `synthetic_items: expected 2, actual 2`, `Restore compare: PASS`.
- Drill: exit 0. `Backup and restore drill: PASS`, `Tables: 2`, `Total rows: 3`, `Temp files deleted: yes`.

Safety refusal with a made-up live-looking target. Run on 2026-12-31:

```bash
cd medhora
node scripts/restore-database.mjs \
  --dump /tmp/task049-scratch/backup/source-20261231T221544Z.dump.json \
  --manifest /tmp/task049-scratch/backup/source-20261231T221544Z.manifest.json \
  --target libsql://adaptive-p6-pilot-example.aws-ap-southeast-1.turso.io
```

Result: exit 1. `Restore failed: Refusing to restore into a database that looks like the live database. Pass --allow-live to confirm.` No connection was made.

Back up the live database before a change. **Not run** by this task. Approved operator only; write `--out` to a private folder outside the repo.

```bash
cd medhora
TURSO_DATABASE_URL=<url> TURSO_AUTH_TOKEN=<token> \
  npm run backup:database -- --out <private-folder-outside-repo>
```

Restore the verified backup into a fresh local scratch copy. **Not run** on live data by this task. Run the same command with the live backup files and a new local target, and require `Restore compare: PASS`.

```bash
cd medhora
npm run restore:database -- \
  --dump <dump-file> --manifest <manifest-file> --target <new-local-file.db>
```

Live restore. **Not run** by this task. Owner-approved only, after the scratch restore passes and write work is stopped.

```bash
cd medhora
npm run restore:database -- \
  --dump <verified-dump-file> --manifest <verified-manifest-file> \
  --target <owner-approved-target-url> --allow-live
```

Check the migration plan without changes. Run on 2026-12-31 with the synthetic local database:

```bash
TURSO_DATABASE_URL=file:/tmp/task049-scratch/source.db \
  npx tsx scripts/migrationRunner.ts --dry-run
```

Result: exit 0. The report had `mode: "dry_run"`, `applied: []`, `recorded: false` and listed the planned migration files. It wrote nothing.

`npx tsx scripts/backupGuard.ts` **was not run on live data**. It writes a restore point to the target database and is only for an owner-approved migration. The guard is tested with in-memory clients by `npm run test:backup`.

TASK-067 runs the guard for real against a synthetic local database, through the drill (`medhora/scripts/backup-guard-step.ts`, which calls the same `api/backup/guard.ts`). The result is in [Backup and restore drill report](BACKUP_RESTORE_DRILL.md). A drill against the live database is still an owner-approved workflow run.

### 8.5 Check the restore worked

1. The restore command prints `Restore compare: PASS` and exits 0. Every table shows `ok` with expected equal to actual row count.
2. The restored table list and row counts match the manifest, and every table reports `spot rows ok`. Do not print or paste rows.
3. The restored dump SHA-256 matches the manifest hash.
4. After a live restore, check `GET /api/health` with `curl -fsS https://adaptive-p6-pilot.gksomani.workers.dev/api/health`: `ok: true`, `database: "ok"` and `build` equal to the approved commit. Run the read-only smoke test with `scripts/verify-cloudflare-deployment.mjs` when the commit is known.
5. Record the date, pass or fail, table count, row counts, dump hash and approval reference in the operations log. Record no learner rows, secrets or URLs with tokens.

## 9. What to do next

- Merge the backup and restore pull request after `CI gate` passes.
- The owner (or Pooja, when the owner asks) runs the `Database Backup and Restore Drill` workflow once on `main` to prove the drill against the live database. The workflow passes `--confirm-live-guard`, because the guard records one restore point row.
- Record the result: date, pass or fail, table count, row counts and dump hash. Do not record learner rows.
- Take a backup before any future live change that writes data, and keep it in a private place.
- Check the Turso dashboard for the current built-in backup and point-in-time restore options. This drill covers logical backup and restore through this repository.
