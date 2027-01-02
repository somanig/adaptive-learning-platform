# Backup and restore drill report

- Result: **PASS**
- Scope: local synthetic database built by scripts/make-drill-fixture.mjs; no live Turso data was read or written
- Date: 2027-01-01T18:47:35.385Z
- Database: source
- Dump SHA-256: b14fd38e9a01fee8d3cb0554a567c4ed7fff437d751904172bd61ee6d493cd60
- Tables: 4
- Total rows: 17

## Backup guard

- Guard ran: yes
- Restore point: c78d80b1-b23a-44a3-9d7c-147444948b52
- Created at: 2027-01-01T18:47:35.710Z
- Age when checked: 0 ms of 3600000 ms allowed
- Restore point in the backup: yes
- Restore point in the restored copy: yes

## Tables, rows and spot rows

| Table | Expected rows | Restored rows | Spot rows |
|---|---:|---:|---|
| curriculum | 7 | 7 | ok |
| practice_attempts | 4 | 4 | ok |
| practice_questions | 5 | 5 | ok |
| restore_points | 1 | 1 | ok |

- Restore round trip: the copy matches the backup
- Restore into the live database refused: yes
- Mismatches: none
- Temporary files deleted: yes

## How this run was produced

```bash
cd medhora
npm run drill:fixture -- --out /tmp/task067-drill/source.db
TURSO_DATABASE_URL=file:/tmp/task067-drill/source.db \
  npm run backup:drill -- \
    --out /tmp/task067-drill/work \
    --report ../docs/BACKUP_RESTORE_DRILL.md \
    --note "local synthetic database built by scripts/make-drill-fixture.mjs; no live Turso data was read or written"
```

`scripts/make-drill-fixture.mjs` writes a small database of made-up rows only:
curriculum, practice questions and practice attempts. No live database is read
and no child data is involved.

The drill does the rest in one run, in this order:

1. `scripts/backup-guard-step.ts` runs the shared guard from `api/backup/guard.ts`.
   The guard records one restore point row (backup metadata, not learner data) and
   refuses a missing or stale one.
2. `scripts/backup-database.mjs` dumps every table in rowid order and signs the
   dump. The manifest keeps a digest of the first three and last three rows of
   each table.
3. `scripts/restore-database.mjs` restores the dump into a fresh local copy, then
   compares the table list, the row counts and the spot-row digests.
4. The drill proves it refuses to restore into a live-looking database before it
   writes the copy.
5. The dump and the copy are deleted, and the same summary is written here.

## Checks that must fail

Each was run by hand on 2 January 2027 against the same synthetic database, and
each refused or failed as intended.

| Check | How | Result |
|---|---|---|
| A row value changes while the row count stays the same | tamper one `answer_text` in the first `practice_attempts` row, re-sign the dump, then `node scripts/restore-database.mjs --dump tampered.dump.json --manifest tampered.manifest.json --target tampered-copy.db` | exit 1. Every count stayed `ok`, spot rows reported `FAIL practice_attempts: spot rows mismatch`, and the message was `Table practice_attempts: the first rows do not match the manifest digest.` No value was printed |
| The restore point is stale | `refuses a restore point that is older than the window` in `tests/backup-drill.test.ts` | `BackupGuardError` raised |
| The guard never ran | `runDrill` called with an empty guard result | drill FAIL, `The backup guard did not return a restore point.` |
| The target is the live database | `restore-database.mjs` with `--target libsql://adaptive-p6-pilot-example.aws-ap-southeast-1.turso.io` | exit 1, `Refusing to restore into a database that looks like the live database.` No connection made |
| The target copy is not empty | `restore-database.mjs` with an existing database as the target | exit 1, `Target database is not empty.` |
| The dump was edited after signing | `restore-database.mjs` with an edited dump | exit 1, `Dump hash does not match the manifest. Stop.` |
| A remote database is used without agreement | `TURSO_DATABASE_URL=libsql://example.invalid.turso.io node scripts/backup-restore-drill.mjs --out ...` | drill FAIL, `This database is remote, and the backup guard records a restore point in it. Pass --confirm-live-guard to agree.` No connection made |

## What this proves, and what it does not

Proved: the guard runs and refuses stale points; a backup is taken; the backup
restores into a fresh copy; the copy has the same table list, the same row counts
and the same first and last rows of every table; the guard marker survives the
round trip; the live database is refused; and no row value, token or URL with a
secret appears in the output or in this report.

Not proved here: a drill against the live Turso database. That needs
`TURSO_AUTH_TOKEN` and an owner-approved run of the manual `Database Backup and
Restore Drill` workflow, which now runs the same guard step and writes the same
report into the workflow step summary.
