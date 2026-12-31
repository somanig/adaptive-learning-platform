# api/guardian

Plain TypeScript module for parent-child links, consent records, child data export and child data deletion. Carries out `docs/ARCHITECTURE.md` section 4.1 (the guardian row), section 5.3 and Phase 5.

The logic is ported from `medhora/worker/guardian.ts`, the guardian routes in `medhora/worker/index.ts`, the pilot's guardian code in `cloudflare/worker.ts`, and the guardian tests in `medhora/tests/guardian-worker.test.ts`. The module has no Firestore, Gemini, database-client or `api/shared/` imports.

## What it owns

- `migrations/0001_guardian.sql`: add-only tables `guardian_links`, `consents` and `data_requests` from section 5.3.
- `linking.ts`: a child gets a pending link with a six-character code; a guardian links by code; guardians list only their own active children; consent status for a child.
- `consent.ts`: grant or withdraw consent for a scope (`practice`, `analytics`, `all`); active consent check; practice guard.
- `export.ts`: build the export for a linked child and mark the export request done.
- `deletion.ts`: delete a child's profile, attempts, account, consents and links, mark the request done, and keep one audit line with no child data.
- `roles.ts`: only the `guardian` role may use guardian operations.
- `errors.ts`, `validation.ts`: safe errors and input checks.

The module does not own `profiles` or `users`; `api/identity` owns role data. Section 5.3 also lists a `guardian_links` table, so `api/identity` and `api/guardian` both define one. This overlap is noted for a later merge decision.

## GuardianStore interface

`ports.ts` defines `GuardianStore` with read and write methods for:

- guardian links: pending code lookup, activation, active link by guardian and learner, lists, delete by learner;
- consents: create, find active, withdraw by scope, lists, delete by learner;
- data requests: create, get, complete, list;
- learner data boundary used by export and deletion: profile read/delete, attempt list/delete, account delete.

A production Turso adapter fills the learner data methods from the identity and practice modules, so guardian code never reads their tables. `MemoryGuardianStore` in `memory.ts` is the test adapter.

Audit writes go through the small `AuditSink` interface in `ports.ts`, so the module does not import `api/shared/`. `MemoryAuditSink` is the test adapter. Audit lines hold only actor, action, target, time and counts.

## Rules

- A guardian reads and changes only children with an active link whose guardian id matches the caller. A wrong guardian gets a refusal.
- A child may practise only with an active link and an active consent whose scope is `practice` or `all`. Scope `analytics` alone does not allow practice.
- Withdrawing consent blocks practice again. Withdrawing `all` withdraws `practice` and `analytics` too.
- An unknown scope is refused.
- Only the `guardian` role may link, list, grant or withdraw consent, export or delete.
- Export returns only that child's records and that guardian's consents.
- Deletion removes the child's profile, attempts, account, consents and links. The completed delete request keeps `learnerId = null` and the audit line keeps counts only, with no child data.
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

The root `test:unit` script also runs `test:guardian`.
