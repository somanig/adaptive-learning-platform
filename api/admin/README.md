# api/admin

Plain TypeScript port of the MEDHORA staff console and pilot admin logic: release actions, user management, review decisions, dashboard counts and audit log views.

## Ownership and boundaries

- Owns user enable and role actions, review queue views, review decisions, topic release and withdrawal records, dashboard counts and audit view reads, plus the change history an admin reads.
- Does not import `medhora/`, `src/`, `server/`, `cloudflare/`, Firestore, Gemini or any network client.
- Other modules are reached only through small ports in `ports.ts`. No table from another module is read or written here.
- `MemoryAdminStore` and `MemoryDashboardSource` in `memory.ts` are the test adapters.

## Ports

- `AdminStore` (`ports.ts`) reads and writes users, review queue items, review decisions, releases and audit lines.
- `AuditReader` (`ports.ts`) is the small read-only interface for the audit view.
- `AdminDashboardSource` (`ports.ts`) supplies learner activity counts for the dashboard without reading attempt tables.
- `AdminActor` (`ports.ts`) carries the caller id and role.

## Rules

- Every action requires the `admin` role. A missing caller, an unknown role, a student, a guardian or a reviewer is refused with status 403.
- User enable and role actions are validated. Unknown roles are refused, never treated as admin.
- Review decisions are bound to the content digest. `changes_requested` needs a note. Two independent approvers are needed per dimension before release.
- Release and withdrawal records name the actor and the time. Withdrawal needs a reason.
- Audit views keep only `id`, `actor`, `action`, `target` and `at`. They never show answers, names, emails, ages or learner data.
- The change history (`readAuditTrail`) keeps one line per role, link, release and report change, newest first. `classifyAuditAction` puts each action code in one family: `user.*` is `role`, `guardian.link*` and `guardian.consent*` are `link`, `release`, `withdraw` and `publish` are `release`, and `report.*` is `report`. Request traffic (`api.request`) has no family and is never shown. It scans the newest 200 lines and then cuts to the requested limit, because request lines share the same log.
- Tests use made-up ids only.

## Schema

No migration is added. All tables this module touches already exist in other modules:

- `users` belongs to `api/identity/` (also created by `medhora/migrations/0001_users_and_profiles.sql`).
- `item_reviews` and `releases` belong to `api/content/` (`api/content/migrations/0001_content.sql`).
- `audit_log` belongs to `api/shared/` (`api/shared/migrations/0001_shared.sql`).

## Running tests

From the repository root:

```sh
npm run test:admin
```

The root `test:unit` script runs this suite at the end.
