# Backup and restore

This guide explains the backup and restore drill for the live database. The live database is the shared MEDHORA and pilot database, `adaptive-p6-pilot`, hosted on Turso (libSQL). See [One database](DATABASE.md).

The drill proves that a full backup exists and that it restores to the same tables and row counts. It does not change the live database.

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

The drill takes a backup into a temporary folder, restores it into a fresh local copy, compares the table list and row counts with the manifest, prints a short summary, and deletes the temporary dump and copy. It exits non-zero on any mismatch.

You need `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the environment. Never write their values in a file, a command shown to others, or logs.

```bash
cd medhora
npm install
TURSO_DATABASE_URL=<url> TURSO_AUTH_TOKEN=<token> npm run backup:drill -- --out /tmp/medhora-drill
```

Use a folder outside the repository for `--out`.

The summary shows only the pass or fail result, the table count, row counts per table, the dump SHA-256 hash and whether the temporary files were deleted. It never shows rows.

### Run the drill from GitHub Actions

Use the manual workflow `Database Backup and Restore Drill` (`.github/workflows/database-backup-restore-drill.yml`). It runs against the live database with the existing repository secrets `TURSO_DATABASE_URL` (variable) and `TURSO_AUTH_TOKEN` (secret). It prints only the summary, uploads no dump, and deletes the temporary files at the end of the job.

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

## 8. What to do next

- Merge the backup and restore pull request after `CI gate` passes.
- The owner (or Pooja, when the owner asks) runs the `Database Backup and Restore Drill` workflow once on `main` to prove the drill against the live database.
- Record the result: date, pass or fail, table count, row counts and dump hash. Do not record learner rows.
- Take a backup before any future live change that writes data, and keep it in a private place.
- Check the Turso dashboard for the current built-in backup and point-in-time restore options. This drill covers logical backup and restore through this repository.
