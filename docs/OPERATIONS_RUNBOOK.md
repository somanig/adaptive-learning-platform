# Operations runbook

This runbook is for the repository owner and an operator of the live P6 pilot Worker. It explains what to watch, how to read the health numbers, and how to undo a bad Worker deploy or topic release in a safe way.

Use simple English. Do not print or copy learner data, tokens, secrets or real account emails into logs, reports or chat. Commands that change the live system need owner approval. Never run ad-hoc SQL against the live database. Apply schema changes only through the governed workflow in `docs/HANDOVER.md`.

## 1. Monitoring and health

### Endpoint

`GET /api/health` is a public, read-only check for the live Worker. It does not need a sign-in token. It returns no learner data and writes no database rows.

Example response:

```json
{
  "ok": true,
  "service": "adaptive-p6-pilot",
  "database": "ok",
  "build": "40-character commit id or null",
  "time": "2026-12-30T10:00:00.000Z",
  "counters": {
    "day": "2026-12-30",
    "requests": 1240,
    "errors": 2,
    "lastAnswerWriteAt": "2026-12-30T09:59:20.000Z",
    "lastAnswerWriteAgeSeconds": 40
  }
}
```

When the database cannot be read, the endpoint returns HTTP `503` with `ok: false` and `database: "unavailable"`. It does not return internal errors or secrets.

Check it with a normal read-only request:

```bash
curl -fsS https://adaptive-p6-pilot.gksomani.workers.dev/api/health
```

### What to look at and what each number means

| Field | What it means | When to act |
|---|---|---|
| `ok` | `true` when the Worker answered and the cheap database read worked. | If `false` or the request fails, check the Worker and D1 status before any other work. |
| `database` | `ok` or `unavailable` for the two cheap reads used by the health check. | `unavailable` means the Worker cannot read D1. Stop release work and tell the owner. |
| `build` | The deployment build id from the Worker setting. It should match the approved `main` commit. | If it does not match the approved record, check the deployment before you continue. |
| `counters.day` | The UTC date for the request and error counts. The counts reset at 00:00 UTC when a new day row starts. | Compare numbers only within the same day. |
| `counters.requests` | Number of API requests handled today, excluding `/api/health` itself and static page requests. | Read it with `errors`. A sudden jump can mean retry loops or a client problem. |
| `counters.errors` | Number of today's API requests that returned an HTTP 5xx server error. Validation errors such as `400`, `401`, `403`, `404`, `409` and `429` are not counted here. | Any new errors are worth checking. A rising count means stop release work and inspect the deployment. |
| `counters.lastAnswerWriteAt` | Time of the most recent saved learner answer attempt in the database, or `null` when no answer has been saved yet. It uses the same timestamp as the saved answer row. | `null` is normal before the first answer. A stale time during expected use means answer writes are not reaching D1. |
| `counters.lastAnswerWriteAgeSeconds` | Age in seconds of `lastAnswerWriteAt`, or `null` when there is no saved answer yet. | During active use this should stay small. A growing age means no answer has been saved recently, or learners are not answering. |

The counters are a small free-plan check, not a full analytics product. Request and error counts are stored in D1 table `ops_daily_counters` (one row per UTC day). Each non-health API request adds one counter write in the background with `waitUntil`, so the response does not wait for the counter update. The health check reads the latest answer time from the indexed `attempts(created_at)` column. Migration `0020_ops_monitoring.sql` adds the table and index.

If the counter update fails, the API response is still returned. The Worker logs only the error name, with no request body or learner data. The health check itself never writes a counter row, so frequent monitoring does not inflate the numbers or add database writes.

## 2. Safe rollback of a bad Worker deploy

Cloudflare keeps earlier Worker versions. A Worker rollback changes only the running Worker code. It does not change D1 data, migrations, learner attempts, progress or topic release state.

### Before you start

1. Stop release and content actions.
2. Ask the repository owner to approve the rollback and record an approval reference.
3. Confirm the current deployment and the previous Worker version. Use a read-only check, for example `bun run cf:inspect` on a machine that already has the ignored `wrangler.local.jsonc` and approved credentials.
4. Do not paste secrets, tokens or account ids into chat or logs.

### Dry run (safe, no changes)

The rollback script is `scripts/rollback-cloudflare-worker.ts`. It reads the Worker deployment list and selects the Worker version that was live before the current version. It prints the plan and the exact command. It does not change anything unless `--execute` is passed.

```bash
ROLLBACK_APPROVAL_REFERENCE=owner-approved-rollback-2026-12-30 \
bunx tsx scripts/rollback-cloudflare-worker.ts --config wrangler.local.jsonc
```

To check the selection logic offline with a saved deployment list, add `--deployments deployment-list.json`. The script refuses when it cannot find an earlier distinct Worker version.

### Execute (owner-approved only)

```bash
ROLLBACK_APPROVAL_REFERENCE=owner-approved-rollback-2026-12-30 \
bunx tsx scripts/rollback-cloudflare-worker.ts --config wrangler.local.jsonc --execute
```

The script runs Wrangler rollback to the selected previous version with a clear message. After the rollback, run the read-only smoke test with the previous build's commit id if you have it:

```bash
DEPLOYMENT_COMMIT=<previous-40-character-commit> node scripts/verify-cloudflare-deployment.mjs
```

Then check `GET /api/health`: `ok` should be `true` and `build` should match the version you rolled back to.

### If rollback is not enough

If the database is wrong, do not roll back the Worker to hide it. Stop and ask the owner to decide whether to restore D1 from a verified Time Travel restore point. Follow `docs/HANDOVER.md` section 9 and the governed workflow. Never restore over the live database without a verified restore point and owner approval.

## 3. Safe undo of one topic release

Withdrawing a topic removes it from student delivery. It does not delete learner evidence. The `attempts` and `progress` rows stay in D1, and `release_audit` records who withdrew the topic, when and why.

Use one of these safe paths:

1. **Admin panel.** Sign in as an administrator, select the topic, open **Content sign-off and release**, and choose **Withdraw this topic**. Enter a clear reason.
2. **Script.** Use `scripts/withdraw-cloudflare-topic.ts`. It calls the same administrator endpoint `POST /api/withdraw-batch` with a signed-in administrator bearer token.

### Dry run (safe, no changes)

```bash
bunx tsx scripts/withdraw-cloudflare-topic.ts \
  --base-url https://adaptive-p6-pilot.gksomani.workers.dev \
  --topic-id <topic-id> \
  --note "Reason for withdrawing this topic"
```

### Execute (owner-approved only)

Set `PILOT_ADMIN_TOKEN` in the shell from an approved administrator sign-in. Do not put the token in a file, command history, chat or Git.

```bash
PILOT_ADMIN_TOKEN=<approved-admin-token> \
bunx tsx scripts/withdraw-cloudflare-topic.ts \
  --base-url https://adaptive-p6-pilot.gksomani.workers.dev \
  --topic-id <topic-id> \
  --note "Reason for withdrawing this topic" \
  --execute
```

The script sends `POST /api/withdraw-batch` with `{ "topicIds": ["<topic-id>"], "note": "..." }`. The endpoint checks the administrator role on the server and writes a `release_audit` row. It clears only the topic release fields. It never deletes attempts or progress.

After withdrawal, check:

- The topic is no longer listed for students and `GET /api/next?topic=<topic-id>` returns `question: null` for a synthetic student.
- `release_audit` has a `withdraw` row with the reason. Use the read-only inspection or admin audit evidence; do not print learner rows.
- Learner evidence is still present. A test in `tests/operationsRollback.test.ts` checks that attempts and progress stay after withdrawal.

To release the topic again after a fix, it must pass the release gate again. Do not create sign-offs or releases in SQL, seeds, scripts or documentation.

## 4. Turso data move and rollback

### Data move
Run `.github/workflows/cloudflare-turso-data-move.yml` manually. Type `MOVE_LIVE_DATA_TO_TURSO` in the confirmation input. The job reads D1 with SELECT statements only, creates the full schema in Turso, copies every table in foreign-key-safe order, and checks per-table row counts. It prints only table names and counts. It stops on any mismatch. Set `allow_non_empty_turso` to true only with explicit instruction; the job warns loudly and still never deletes rows.

### Rollback to the previous Worker version
A Worker rollback changes only the running Worker code. It does not change Turso data. Follow section 2 of this runbook and use `scripts/rollback-cloudflare-worker.ts`. After rollback, check `GET /api/health`: `ok` should be `true` and `build` should match the previous commit.

## 5. Child data retention job

The schedule and the reasons for each period are in [Child data retention policy](RETENTION_POLICY.md). This section is the day-to-day view.

### What runs, and when

The unified API Worker runs one retention tick a day from the cron trigger in `api/worker/wrangler.jsonc` (17:10 UTC, 01:10 Singapore). The tick counts every data type past its keep date and deletes only when the safety gate passes.

### Check that last night ran

1. Read the newest audit lines with action `retention.run_dry_run`, `retention.run_refused` or `retention.run_applied` and target `retention`. The read-only inspection workflow is the safe way in.
2. In the Worker log, find the structured event `retention.dry_run`, `retention.applied`, `retention.skipped` or `retention.failed` for that night. It carries the row count, the number of data types, the capped count and the refusal count.
3. No line and no event for a night means the tick did not run. Check that the Worker has the cron trigger and the database values.

### Turn deletion on or off

- Off: set the `retention.apply` flag to false, or set `RETENTION_MODE` to `off`, and deploy. Both stop the job before any delete.
- On: let the dry run log first, then set `retention.apply` to true and `RETENTION_MODE` to `apply`, and deploy. Deploying is a release action and needs the owner.
- Never change the safety checks, the 30 day floor, the 26 hour restore-point window or the row cap to make a run pass. Fix the cause instead.

### When a run says refused

The reasons are plain sentences in the report and in the log event. The usual four:

| Reason | What to do |
|---|---|
| `The retention flag is off.` | Expected until the owner turns deletion on. Nothing to fix. |
| `The newest database restore point is N hours old...` | Take a backup, then wait for the next night. Deletion never runs without a recent restore point. |
| `This is not the production environment.` | Expected on a development or staging Worker. |
| `A dry run was asked for, so nothing is deleted.` | Expected while `RETENTION_MODE` is `dry-run`. |

### When a run says capped

The run stopped at the row cap for one data type (`RETENTION_MAX_ROWS`, default 2000). That is normal after a long gap. The next night clears more. Raise the cap only with the owner, and only after reading the counts.

### When a run fails

The tick rethrows, so the invocation shows as failed in the Worker log. Read the error, fix the cause, and do not retry by hand. The next night runs on its own.
