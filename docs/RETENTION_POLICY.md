# Child data retention policy

This page is the retention schedule for every kind of child data the platform keeps, and it explains the job that enforces it.

- The schedule lives in code: `api/guardian/retentionPolicy.ts`.
- The safety gate that runs before any delete lives in `api/guardian/retentionSafety.ts`.
- The job body lives in `api/guardian/retentionRun.ts`.
- The daily tick lives in `api/worker/scheduled.ts`, wired to the cron trigger in `api/worker/wrangler.jsonc`.

This policy carries out `docs/ARCHITECTURE.md` section 4.1 (the guardian row owns child data deletion), roadmap item 18 (TASK-064) and the promise in `docs/PRIVACY_NOTICE.md` that a child's records are deleted within a reasonable time.

## 1. What is kept for how long

| Child data | Kept for | Then | Why |
|---|---|---|---|
| The answer a child typed on a practice attempt | 90 days | The text is cleared. The attempt, the right-or-wrong mark and the time stay. | The learning engine has read the answer by then, and progress sums only need the mark. |
| The saved note of which mistake was made | 24 months | Deleted | A mistake note only helps while the child is still working on that objective. |
| One row per answered question | 24 months | Deleted | Longer than any child stays on one primary level. |
| One row per practice or check session | 24 months | Deleted | A session row only groups the attempts inside it. |
| The list of attempts the learning engine has already applied | 24 months | Deleted | The list only stops a second apply, which cannot happen two years later. |
| Mastery evidence per objective | 24 months | Deleted | Evidence older than two years no longer describes what the child can do now. |
| Routine request audit lines (`api.request`) | 90 days | Deleted | One line per API request holds no child data and is only kept to trace a fault. |

## 2. What is never expired by age

| Data | Why it stays |
|---|---|
| Accounts, profiles and role rows | A closed account is removed through the guardian deletion request, not by age. |
| Guardian links and consent records | Proof of consent must stay while the link and the account exist. |
| Export and delete requests | They hold no child identifier and show that a request was answered. |
| Decision audit lines (deletion, export, retention run, release, admin change) | The record of what was decided must stay readable. |
| Content, questions, reviews and releases | Not child data, and the review record must stay. |

The retention store port has no method that could reach these rows. A rule for them cannot be added by editing data, only by changing code in a reviewed pull request.

## 3. The safety gate

A run may delete only when all of these hold. Every other case still counts the rows that would expire, then stops without changing anything.

1. **A dry run was not asked for.** `RETENTION_MODE` set to `dry-run` counts only.
2. **The environment is production.** A development or staging Worker counts and stops.
3. **The `retention.apply` feature flag is on.** The flag ships off and is in `DEFAULT_FLAGS`.
4. **A database restore point exists and is no older than 26 hours.** This is the backup-before-delete rule.
5. **The clock is sane.** A run time before 1 January 2026 is refused, because a wrong clock would expire everything at once.
6. **The policy is valid.** Every data type appears once, keeps at least 30 days, and says what it does in plain words. A bad edit stops the job instead of deleting more.

Two more guards sit inside the run itself:

- **A row cap.** At most `RETENTION_MAX_ROWS` rows change per data type per run (default 2000). A capped run is reported as capped so a person looks before the next night.
- **No orphan rows.** An attempt is kept while a mistake note still points at it, and a session is kept while an attempt still points at it.

## 4. What one run does

```
cron 17:10 UTC (01:10 Singapore)
  └─ resolve RETENTION_MODE ── off ────────► record retention.skipped, stop
  └─ build job ── no database values ─────► record retention.skipped, stop
  └─ read the retention.apply flag
  └─ read the newest restore point
  └─ safety gate (6 checks) ── any refusal ─► count each type, record retention.run_refused
  └─ all checks pass ─────────────────────► change rows, record retention.run_applied
```

Every run writes one audit line with counts only: the actor is `retention-job`, the action is `retention.run_applied`, `retention.run_refused` or `retention.run_dry_run`, and the target is `retention`. No child id, name, email, age or answer reaches the audit log.

The per-type counts also go to the Worker log as one structured event (`retention.applied`, `retention.dry_run`, `retention.failed`), which is what the dashboards in TASK-047 read.

## 5. Turning it on

The cron trigger ships with `RETENTION_MODE` set to `dry-run`, so the job proves itself before it deletes anything.

1. Let the nightly dry run log for a few nights and read the counts in the Worker log.
2. Turn the flag on for the run you intend: `retention.apply` = true.
3. Set `RETENTION_MODE` to `apply` for that Worker environment, then deploy. Deploying is a release action and needs the owner.
4. Check the next night's audit line: it must say `retention.run_applied`, and the capped count must be zero or explainable.
5. To stop deletions at any time, set the flag back to false or `RETENTION_MODE` to `off`. Both stop the job before any delete.

## 6. Checking a run

Two questions, both answerable from the read-only sources:

- **Did the job run?** Look for the audit lines with action `retention.run_dry_run`, `retention.run_refused` or `retention.run_applied` and target `retention`, newest first. They hold the time and the counts.
- **What did it refuse, and why?** The refusal reasons are in the returned report and the structured log event. They are plain sentences such as "The retention flag is off." or "The newest database restore point is 31 hours old."

The read-only inspection workflow (`.github/workflows/cloudflare-live-readonly-inspection.yml`) is the safe way to see those rows without touching learner data.

## 7. A refusal is not a fault

A refused run is normal: it means one of the six checks did not hold. The usual reasons are a dry-run setting, the flag off, a Worker in a non-production environment, or no backup in the last 26 hours. Fix the cause, then wait for the next night. Never lower the floor, the restore-point window or the row cap to make a run pass.

## 8. Tests

```sh
npm run test:retention
```

That runs the policy, the safety gate, the run, the real SQL statements against a real libSQL database, and the scheduled tick. The root `test:unit` script covers the same tests through the guardian, adapter and worker groups.

## 9. Open items

- The cron trigger and the flag only take effect after the unified API Worker with these files is deployed. Nothing is deployed by this task.
- The `/next` and practice screens keep working with no data changes if the job is switched off.
- `docs/PRIVACY_NOTICE.md` (TASK-063) should state these periods in the wording a parent reads. This page is the source of the numbers.
