# api/guardian

Plain TypeScript module for parent-child links, consent records, child data export and child data deletion. Carries out `docs/ARCHITECTURE.md` section 4.1 (the guardian row), section 5.3 and Phase 5.

The logic is ported from `medhora/worker/guardian.ts`, the guardian routes in `medhora/worker/index.ts`, the pilot's guardian code in `cloudflare/worker.ts`, and the guardian tests in `medhora/tests/guardian-worker.test.ts`. The module has no Firestore, Gemini, database-client or `api/shared/` imports.

## What it owns

- `migrations/0001_guardian.sql`: add-only tables `guardian_links`, `consents` and `data_requests` from section 5.3.
- `linking.ts`: a child gets a pending link with a six-character code; a guardian links by code; guardians list only their own active children; consent status for a child.
- `consent.ts`: grant or withdraw consent for a scope (`practice`, `analytics`, `all`); active consent check; practice guard.
- `export.ts`: build the export for a linked child from every store that keeps child data, and mark the export request done.
- `deletion.ts`: delete a child's records in every store (practice sessions, practice attempts, misconception events, mastery, the mastery ledger, the identity row, the guardian boundary rows, consents and links), mark the request done, and keep one audit line with no child data.
- `retentionPorts.ts`, `retentionPolicy.ts`, `retentionSafety.ts`, `retentionRun.ts`: the child
  data retention schedule, the safety gate every run passes, and the job body. See
  `docs/RETENTION_POLICY.md` for the schedule in plain words.
- `monthlyWindow.ts`, `monthlySummaryPorts.ts`, `monthlySummary.ts`: the parent's monthly progress
  plan (TASK-062). It reads one Singapore month of the child's own saved work and names strengths,
  gaps and next goals in plain words. Reachable at
  `GET /api/guardian/monthly-summary?learnerId=<id>&month=YYYY-MM` through
  `api/worker/routes/guardian.ts`; `month` is optional and defaults to the current month.
- `roles.ts`: only the `guardian` role may use guardian operations.
- `errors.ts`, `validation.ts`: safe errors and input checks.

The module does not own `profiles` or `users`; `api/identity` owns role data. `guardian_links` is defined only in `migrations/0001_guardian.sql`, in the shape `docs/ARCHITECTURE.md` section 5.3 lists and the live Turso table uses. `api/identity` reads that same table rather than keeping a copy, so a child has one authoritative link row.

## GuardianStore interface

`ports.ts` defines `GuardianStore` with read and write methods for:

- guardian links: pending code lookup, activation, active link by guardian and learner, lists, delete by learner;
- consents: create, find active, withdraw by scope, lists, delete by learner;
- data requests: create, get, complete, list;
- learner data boundary used by export and deletion: profile read/delete, attempt list/delete, account delete.

A production Turso adapter fills the learner data methods from the identity and practice modules, so guardian code never reads their tables. `MemoryGuardianStore` in `memory.ts` is the test adapter.

`ports.ts` also defines `LearnerRecords`, the boundary for every store that keeps child data beyond the guardian tables: the child's identity row, practice sessions, practice attempts, misconception events, mastery rows and the mastery applied-attempts ledger. Export reads it and deletion clears it, so no store is missed and no module's tables are read directly. `TursoLearnerRecords` is the production adapter and `MemoryLearnerRecords` is the test adapter.

`retentionPorts.ts` defines `RetentionStore`, the boundary for the scheduled retention job. Its
target list is closed (saved answers, mistake notes, attempts, sessions, the mastery ledger, mastery
evidence and routine request audit lines), so the job has no statement that could delete an account, a
guardian link, a consent, a data request, a decision audit line or content. `TursoRetentionStore` is the
production adapter and `MemoryRetentionStore` is the test adapter.

Audit writes go through the small `AuditSink` interface in `ports.ts`, so the module does not import `api/shared/`. `MemoryAuditSink` is the test adapter. Audit lines hold only actor, action, target, time and counts.

## Rules

- A guardian reads and changes only children with an active link whose guardian id matches the caller. A wrong guardian gets a refusal.
- A child may practise only with an active link and an active consent whose scope is `practice` or `all`. Scope `analytics` alone does not allow practice.
- Withdrawing consent blocks practice again. Withdrawing `all` withdraws `practice` and `analytics` too.
- An unknown scope is refused.
- Only the `guardian` role may link, list, grant or withdraw consent, export or delete.
- Export returns only that child's records, from every store, and that guardian's consents.
- Deletion removes the child's records from every store. Each delete reports its count, a repeat delete removes nothing, and audit lines are never removed. The completed delete request keeps `learnerId = null` and the audit line keeps counts only, with no child data.
- Retention deletes only when every safety check holds: not a dry run, production, the `retention.apply`
  flag on, a restore point no older than 26 hours, a sane clock and a valid policy. A refused run counts
  and stops. A run never removes a row another row still points at, and never touches a decision audit line.
- The monthly summary needs an active link and an active consent for `analytics` or `all`. It reads
  only that guardian's linked child, never names a child, never shows a typed answer, and never ranks
  the child against another child or a score.
- A month is the calendar month in Singapore time and half-open: the first moment is inside, the start
  of the next month is not. A month the code cannot read is refused, not guessed.
- A topic needs at least four questions in the month before it is called a strength or a gap. Titles
  come from the curriculum; an objective with no title shows plain words, never an internal id.
- Tests use made-up sample ids and data only.

## Running tests

From the repository root:

```sh
npm run test:guardian
```

or

```sh
npx tsx --test api/guardian/tests/*.test.ts
```

The root `test:unit` script also runs `test:guardian`. The retention tests on their own:

```sh
npm run test:retention
```
