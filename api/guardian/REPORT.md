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

