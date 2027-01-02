# TASK-018 - Guardian module report

## Outcome and scope

Port of guardian links, consent, export and delete into `api/guardian/` as plain TypeScript with one store interface. Only `api/guardian/`, root `package.json` scripts and `docs/AGENT_TASKS.md` changed. No Firestore, Firebase, Gemini, database-client or `api/shared/` import is in `api/guardian/`. The migration was not run. No merge or deploy by the agent.

## Source files read

- `docs/AGENT_TASKS.md` (TASK-018), `docs/CODING_RULES.md`, `docs/ARCHITECTURE.md` section 4.1, 5.3 and Phase 5.
- `medhora/worker/guardian.ts`, the guardian routes in `medhora/worker/index.ts`, `medhora/migrations/0006_guardian.sql`.
- `cloudflare/worker.ts` and `cloudflare/database.ts` (guardian link, consent, export and deletion).
- `medhora/tests/guardian-worker.test.ts`.

## Ported behaviour

- Link a guardian to a child by a short code, list linked children, refuse a reuse or self-link, and scope every read to the guardian.
- Grant or withdraw consent for a scope. Only `practice` or `all` lets a child practise; analytics alone does not; withdrawal blocks practice again; an unknown scope is refused.
- Check whether consent is active, including guardian ownership and link status.
- Export returns only that child's linked records.
- Delete removes the child's profile, attempts, account, consents and links, marks the request done, clears the learner id, and keeps an audit line with counts only and no child data. Consent withdrawal also keeps a child-free audit line.
- `GuardianStore` and `AuditSink` live in `ports.ts`. `MemoryGuardianStore` and `MemoryAuditSink` in `memory.ts` serve tests.

## Changed files and line counts

| File | Purpose | Lines |
|---|---|---:|
| `api/guardian/ports.ts` | `GuardianStore`, `LearnerRecords`, `AuditSink` and record types | 207 |
| `api/guardian/roles.ts` | Guardian role guard | 13 |
| `api/guardian/errors.ts` | Safe structured errors | 28 |
| `api/guardian/validation.ts` | Input checks and clock helper | 33 |
| `api/guardian/memory.ts` | In-memory `GuardianStore`, `LearnerRecords` and `AuditSink` | 357 |
| `api/guardian/linking.ts` | Link code, link by code, list children, consent status | 132 |
| `api/guardian/consent.ts` | Grant or withdraw consent, active check, practice guard | 130 |
| `api/guardian/export.ts` | Build linked child export across every store | 107 |
| `api/guardian/deletion.ts` | Delete child records in every store, keep child-free audit line | 92 |
| `api/guardian/index.ts` | Public exports | 9 |
| `api/guardian/migrations/0001_guardian.sql` | Add-only `guardian_links`, `consents`, `data_requests` | 53 |
| `api/guardian/README.md` | Ownership, store interface, rules, test command | 57 |
| `api/guardian/tests/helpers.ts` | Synthetic sample ids, clocks and profile | 36 |
| `api/guardian/tests/types.ts` | Test type aliases | 9 |
| `api/guardian/tests/guardianJourney.test.ts` | Ported link-consent-export-withdraw-delete journey and role refusals | 152 |
| `api/guardian/tests/consent.test.ts` | Consent scopes, withdrawal, wrong guardian, audit privacy | 140 |
| `api/guardian/tests/linking.test.ts` | Code reuse, case handling, self-link, guardian scoping | 50 |
| `api/guardian/tests/export.test.ts` | Scoped export and wrong guardian refusal | 94 |
| `api/guardian/tests/deletion.test.ts` | Deletion counts, child-free audit, wrong guardian refusal | 86 |
| `api/guardian/tests/memory.test.ts` | Store scoping, copies, withdrawal, requests, audit sink | 126 |
| `package.json` | Adds `test:guardian` and chains it into `test:unit`, keeping all other scripts | 71 |

Total in `api/guardian/`: 1,681 lines across 20 files. No source or test file is above 267 lines.

## Rule notes

- F4: `docs/tasks/ROADMAP_TASKS.md` was already 604 lines and grew by 2 to record this build note, which the
  task asks for. It is a task list, not code.
- No new package (D3). No migration (D1, D2 untouched). No new database.
- M1: retention lives in `api/guardian/` because `docs/ARCHITECTURE.md` section 4.1 gives that module child
  data deletion. Its SQL lives in `api/adapters/`, so no module reads another module's tables (M3).

## Checks and results

- `bun run lint`: passed.
- `bun run test:guardian`: 26 tests passed, 0 failed.
- `bun run test:shared`: 24 passed. `bun run test:practice`: 73 passed.
- Forbidden imports in `api/guardian/`: none.
- `node scripts/checkRepoSafety.mjs` on the branch diff: passed.
- Freebuff local check before merge: 26 guardian tests pass, typecheck passes, CI gate green on the PR head.
- Migration not run. No deploy.

## Open items

- Resolved by TASK-046: `api/identity` no longer defines a second `guardian_links`. One canonical table is used. See the TASK-046 section below.
- The HTTP routes for these stores are later integration work.

## TASK-046 - Export and delete across all Turso stores

### Outcome and scope

One request now builds a full export from every store that keeps child data, and one delete clears every store. The completed delete request keeps `learnerId = null` and exactly one audit line holding counts only. Audit lines are never removed.

Two blockers had to be settled first.

**One canonical link table.** `guardian_links` existed in three shapes. The live Turso table (`medhora/migrations/0006_guardian.sql`, read by `medhora/worker/guardian.ts`) is `(id, guardian_user_id, learner_id, link_code, status, created_at, updated_at)`, which is the shape `docs/ARCHITECTURE.md` section 5.3 specifies. `api/identity` defined an incompatible second shape and the adapter layer added `guardian_family_links`, a copy under a new name. A cross-store delete cannot be correct while a child's authorization rows can sit in a second link table, so both duplicates were removed and the identity reader now reads the canonical table with a real `status = 'active'` filter. The owner approved editing the two unrun API module migrations for this; no production migration was touched and none was run.

**Every store must be reachable.** Guardian code may not read another module's tables, so the practice and learning stores are reached through a new `LearnerRecords` port rather than direct SQL.

### Changed files and line counts

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/guardian/ports.ts` | changed | Adds `LearnerRecords` and the practice, learning and identity record types | 207 | `exportAllStores`, `deleteAllStores`, typecheck |
| `api/guardian/export.ts` | changed | Export fills every store section and takes the learner-records port | 107 | `export.test.ts`, `exportAllStores.test.ts` |
| `api/guardian/deletion.ts` | changed | Delete clears every store, counts per store, one audit line | 92 | `deletion.test.ts`, `deleteAllStores.test.ts` |
| `api/guardian/memory.ts` | changed | Adds `MemoryLearnerRecords` with seeding helpers | 357 | `memory.test.ts`, `exportAllStores`, `deleteAllStores` |
| `api/guardian/tests/exportAllStores.test.ts` | added | Export covers all stores, scoped to the child, wrong guardian refused | 148 | itself |
| `api/guardian/tests/deleteAllStores.test.ts` | added | Delete clears all stores, other family untouched, audit kept, rerun safe | 205 | itself |
| `api/guardian/tests/export.test.ts` | changed | Passes the learner-records port | 94 | itself |
| `api/guardian/tests/deletion.test.ts` | changed | Passes the port and asserts the full count set | 92 | itself |
| `api/guardian/tests/guardianJourney.test.ts` | changed | Passes the port | 152 | itself |
| `api/guardian/README.md` | changed | Port list, rules and the resolved table note | 70 | docs review |
| `api/guardian/REPORT.md` | changed | This section | 175 | docs review |
| `api/adapters/turso/learnerRecords.ts` | added | `TursoLearnerRecords` over the identity, practice and learning tables | 183 | `api/adapters/turso/tests/learnerRecords.test.ts` |
| `api/adapters/turso/tests/learnerRecords.test.ts` | added | Real libSQL reads and deletes, scoping, injection shape, other learner intact, repeat delete | 135 | itself |
| `api/adapters/turso/guardian.ts` | changed | Uses the canonical `guardian_links` | 388 | `guardian.test.ts` |
| `api/adapters/turso/identity.ts` | changed | Reads canonical `guardian_links` with an active-status filter | 60 | `identity.test.ts` |
| `api/adapters/turso/rows.ts` | changed | Adds `readNumber` for the mastery strength column | 50 | used by `learnerRecords.test.ts` |
| `api/adapters/turso/tests/identity.test.ts` | changed | New query shape plus a revoked-row refusal test | 111 | itself |
| `api/adapters/turso/tests/tursoTestDb.ts` | changed | Applies the identity and guardian migrations so a name collision fails a test | 76 | all `test:adapters` suites |
| `api/adapters/turso/migrations/0001_domain_tables.sql` | changed | Drops `guardian_family_links`; links use the canonical table | 145 | `test:adapters` |
| `api/identity/migrations/0001_identity.sql` | changed | Keeps `profiles` only; no second link table | 10 | `test:adapters` harness |
| `api/identity/README.md`, `api/identity/REPORT.md` | changed | Record that links come from the canonical table | 50, 80 | docs review |
| `api/adapters/README.md`, `api/adapters/REPORT.md` | changed | Naming table and TASK-046 note | 84, 74 | docs review |
| `docs/GUARDIAN_CONSENT_EXPORT_DELETION.md` | changed | Runbook line on how to check a request finished | 41 | docs review |
| `docs/tasks/TASK-036-050.md` | changed | TASK-046 Status line and this agent report only | 200 | docs review |

### Deleting a child, in order

Leaf rows first, so no row is left pointing at a parent that is gone: misconception events (they reference attempts), practice attempts (they reference sessions), sessions, the mastery ledger, mastery rows, the guardian boundary attempts, the guardian profile, the account, the identity row, consents, then links. The data request is completed and the audit line is written last. Consent rows before links means the child's authorization is gone before the guardian can no longer see them.

### Checks and results

Recorded in the pull request. The module and adapter suites, the type check and the repository checks all pass. No migration was run and nothing was deployed.

# TASK-064 - Child data retention policy and retention expiry

## Outcome

The plan for how long each kind of child data is kept now lives in code, and a daily job enforces it. The job deletes, or clears saved answer text, only after its safety gate passes. Every run counts and audits, so the counts exist even on a night when nothing is deleted.

The policy in plain words is `docs/RETENTION_POLICY.md`. The schedule is `api/guardian/retentionPolicy.ts`. The safety gate is `api/guardian/retentionSafety.ts`. The job body is `api/guardian/retentionRun.ts`. The daily tick is `api/worker/scheduled.ts`, built from the environment by `api/worker/retentionJob.ts`, and triggered by the cron entry in `api/worker/wrangler.jsonc`.

## Files

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `api/guardian/retentionPorts.ts` | added | Closed data-type list and the `RetentionStore` boundary | 45 | `retentionRun.test.ts`, `retention.test.ts` |
| `api/guardian/retentionPolicy.ts` | added | The retention schedule, the 30 day floor and policy validation | 137 | `retentionPolicy.test.ts` |
| `api/guardian/retentionSafety.ts` | added | The gate: mode, environment, flag, restore point, clock, policy | 83 | `retentionSafety.test.ts` |
| `api/guardian/retentionRun.ts` | added | One run: count or change, row cap, one audit line with counts | 91 | `retentionRun.test.ts` |
| `api/guardian/retentionMemory.ts` | added | Test store that mirrors the SQL rules and both orphan guards | 148 | `retentionRun.test.ts`, `scheduledRetention.test.ts` |
| `api/guardian/index.ts` | changed | Exports the retention surface | 14 | type check |
| `api/guardian/tests/retentionPolicy.test.ts` | added | Floor, unique types, order, cut-off maths, refusals | 77 | itself |
| `api/guardian/tests/retentionSafety.test.ts` | added | Every refusal reason, the boundary hour, the owners' manual path | 109 | itself |
| `api/guardian/tests/retentionRun.test.ts` | added | Dry run, applied run, anonymise, cap, refused apply, audit shape | 187 | itself |
| `api/adapters/turso/retention.ts` | added | `TursoRetentionStore`: one fixed statement pair per data type | 120 | `retention.test.ts` |
| `api/adapters/turso/tests/retention.test.ts` | added | Real libSQL: guards, anonymise, cap, restore point, null case | 167 | itself |
| `api/adapters/turso/tests/tursoTestDb.ts` | changed | Applies the backup migration so `restore_points` exists | 75 | `test:adapters` |
| `api/worker/scheduled.ts` | added | Mode parsing, job call, monitor event, failure rethrow | 70 | `scheduledRetention.test.ts` |
| `api/worker/retentionJob.ts` | added | Builds the Turso job from the environment, or null | 58 | `scheduledRetention.test.ts` |
| `api/worker/index.ts` | changed | Adds the `scheduled` export | 44 | `scheduledRetention.test.ts` |
| `api/worker/env.ts` | changed | Database and retention values in `WorkerEnv` | 15 | type check |
| `api/worker/wrangler.jsonc` | changed | Daily cron trigger and `RETENTION_MODE: dry-run` | 20 | `npm run build:worker` |
| `api/worker/tests/scheduledRetention.test.ts` | added | Mode, skip, dry run, applied, failure, end-to-end ticks | 174 | itself |
| `api/shared/flags.ts` | changed | New `retention.apply` flag, off by default | 139 | `test:shared` |
| `package.json` | changed | `test:retention` script | 83 | run in the PR checks |
| `api/guardian/README.md` | changed | Retention files, port, rules and the test command | 75 | docs review |
| `api/adapters/README.md` | changed | The new adapter line | 55 | docs review |
| `api/worker/README.md` | changed | The scheduled job section | 122 | docs review |
| `docs/RETENTION_POLICY.md` | added | The schedule, the gate and how to switch the job on | 103 | docs review |
| `docs/OPERATIONS_RUNBOOK.md` | changed | Section 5: check, refusals, capped runs, failures | 184 | docs review |
| `docs/tasks/ROADMAP_TASKS.md` | changed | The TASK-064 build note | 606 | docs review |

## What one run does

Each data type has one keep period and one action. `attempt_answers` is the only anonymise rule: after 90 days the typed answer and the mistake code are cleared, and the attempt, the right-or-wrong mark and the time stay. Everything else past its date is deleted.

Order matters and matches the foreign keys: saved answers, mistake notes, attempts, sessions, the mastery ledger, mastery evidence, then routine request audit lines.

Two guards run inside each statement:

- an attempt is kept while a mistake note still points at it;
- a session is kept while an attempt still points at it.

Without them a capped run could remove a parent row that a child row still references.

## Safety before any delete

A run changes data only when all six hold: a dry run was not asked for, the environment is production, the `retention.apply` flag is on, a restore point exists and is no older than 26 hours, the clock is on or after 1 January 2026, and the policy is valid. Otherwise the run counts every type, writes `retention.run_refused` or `retention.run_dry_run`, and stops. The row cap (2000 per type by default) reports `capped` so a person looks before the next night.

## Not done, on purpose

- No migration, no schema change, no new database. The job reads and writes only tables that already exist: `attempts`, `sessions`, `misconception_events`, `mastery`, `mastery_applied_attempts`, `audit_log` and `restore_points`.
- Nothing was deployed. The cron trigger and the flag take effect only when this Worker is deployed, which is an owner release action.
- No new package. The job uses `@libsql/client`, `node:test` and Wrangler, which the repository already uses.
- `docs/PRIVACY_NOTICE.md` is left to TASK-063. This policy page holds the numbers; the notice should state them in the wording a parent reads.

## Checks

| Check | Result |
|---|---|
| `npm run lint` | pass |
| `npm run test:retention` | 44 tests pass |
| `npm run test:unit` | pass, including the guardian, adapter and worker groups that now run the retention tests |
| `npm run build` | pass |
| `npm run build:worker` | pass, the cron entry is accepted by Wrangler |
| `npm run question-bank:validate-drafts` | pass |

## TASK-062 - Parent monthly progress summary

### Outcome and scope

One read model that builds the parent's monthly plan from the child's own work: strengths, gaps and
next goals for one month, in plain words, plus the activity counts behind them. It extends
`api/guardian/` because the parent is the reader. Only `api/guardian/`, one route in
`api/worker/routes/guardian.ts` and docs changed. No migration, no schema change, no new package, no
deploy and no live database change.

### Files

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---|---|
| `api/guardian/monthlyWindow.ts` | added | Resolves a requested month into a Singapore half-open window | 74 | `api/guardian/tests/monthlyWindow.test.ts` |
| `api/guardian/monthlySummaryPorts.ts` | added | The child-work port and the summary view shapes | 50 | used by both summary test files |
| `api/guardian/monthlySummary.ts` | added | Builds the summary: authorization, joins, ratings, goals, wording | 282 | `api/guardian/tests/monthlySummary.test.ts` |
| `api/guardian/index.ts` | changed | Exports the three new files | 17 | `npm run test:guardian` |
| `api/worker/routes/guardian.ts` | changed | `GET /api/guardian/monthly-summary`, guardian role, read rate limit | 163 | `api/worker/tests/guardianMonthlySummaryRoute.test.ts` |
| `api/guardian/tests/monthlyWindow.test.ts` | added | Month parsing, boundaries, refusals | 50 | itself |
| `api/guardian/tests/monthlySummary.test.ts` | added | Strengths, gaps, goals, filtering, permissions, empty month, no leak | 339 | itself |
| `api/worker/tests/guardianMonthlySummaryRoute.test.ts` | added | The route end to end through the Worker app | 133 | itself |

### Rules applied

- M3: the summary never reads practice or learning tables. It reads through `MonthlyWorkSource`,
  which the Worker fills from `LearnerRecords` and the curriculum titles from `ContentRepository`.
- S1/S2: `learnerId` is required text, an unreadable `month` is a 400, and a missing link or consent
  is refused before any record is read.
- An attempt names a session and the session names the objective, so the month is grouped through
  that join. An attempt whose session is unknown still counts in the activity totals but is attributed
  to no topic, rather than being guessed at.
- An attempt with an unreadable timestamp is skipped, so one corrupt row cannot break a parent's page.
- P2: sample ids and made-up work only in tests. The payload holds no names, no typed answers and no
  other child's rows.

### Not done, on purpose

- No screen. The MEDHORA parent area (`medhora/src/components/GuardianDashboard.tsx`) still reads
  `medhora/worker/guardian.ts`, and the unified API Worker in `api/worker/` is not deployed. The
  summary is therefore served and tested at the API level only until MEDHORA moves to that Worker, or
  until a MEDHORA-side route is added as its own task. `medhora/` was left untouched, as
  `docs/AGENT_CONTEXT.md` requires.
- No email and no push. TASK-078 sends the weekly parent summary from this monthly data.

### Checks

| Check | Result |
|---|---|
| `npx tsc --noEmit` | pass, after `npm install --no-save --legacy-peer-deps eslint@10.17.0` as `docs/AGENT_CONTEXT.md` says |
| `npm run lint` | pass |
| `npm run test:guardian` | 77 tests pass |
| `npm run test:worker` | 137 tests pass |
| `npm run test:unit` | pass, 15 groups, every group `fail 0` |
| `npm run build` | pass |
