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
| `api/guardian/ports.ts` | `GuardianStore`, `AuditSink` and record types | 126 |
| `api/guardian/roles.ts` | Guardian role guard | 13 |
| `api/guardian/errors.ts` | Safe structured errors | 28 |
| `api/guardian/validation.ts` | Input checks and clock helper | 33 |
| `api/guardian/memory.ts` | In-memory `GuardianStore` and `AuditSink` | 267 |
| `api/guardian/linking.ts` | Link code, link by code, list children, consent status | 132 |
| `api/guardian/consent.ts` | Grant or withdraw consent, active check, practice guard | 130 |
| `api/guardian/export.ts` | Build linked child export | 66 |
| `api/guardian/deletion.ts` | Delete child records, keep child-free audit line | 74 |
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

- `api/identity` and `api/guardian` both define `guardian_links`. One table must be chosen before the Turso adapters land.
- The Turso adapter for `GuardianStore` and the HTTP routes are later integration work.
