# api/admin

Plain TypeScript port of the MEDHORA staff console and pilot admin logic: release actions, user management, review decisions, dashboard counts and audit log views.

## Ownership and boundaries

- Owns user enable and role actions, review queue views, review decisions, topic release and withdrawal records, dashboard counts and audit view reads.
- Does not import `medhora/`, `src/`, `server/`, `cloudflare/`, Firestore, Gemini or any network client.
- Other modules are reached only through small ports in `ports.ts`. No table from another module is read or written here.
- `MemoryAdminStore` and `MemoryDashboardSource` in `memory.ts` are the test adapters.

## Ports

- `AdminStore` (`ports.ts`) reads and writes users, review queue items, review decisions, releases and audit lines.
- `AuditReader` (`ports.ts`) is the small read-only interface for the audit view.
- `AdminDashboardSource` (`ports.ts`) supplies learner activity counts for the dashboard without reading attempt tables.
- `AdminActor` (`ports.ts`) carries the caller id and role.
- `FeedbackStore` (`ports.ts`) saves a feedback entry with its audit line in one call, reads one entry, lists a sender's own entries and lists the inbox. It also carries the small user lookup the enabled-admin check needs.

## Rules

- Every action requires the `admin` role. A missing caller, an unknown role, a student, a guardian or a reviewer is refused with status 403.
- User enable and role actions are validated. Unknown roles are refused, never treated as admin.
- Review decisions are bound to the content digest. `changes_requested` needs a note. Two independent approvers are needed per dimension before release.
- Release and withdrawal records name the actor and the time. Withdrawal needs a reason.
- Audit views keep only `id`, `actor`, `action`, `target` and `at`. They never show answers, names, emails, ages or learner data.
- Tests use made-up ids only.

## Feedback inbox (TASK-079)

A signed-in member sends feedback, reads their own, and an enabled admin answers it.

| File | Job |
|---|---|
| `feedback.ts` | `submitFeedback`, `listMyFeedback`, `listFeedbackInbox`, `replyToFeedback` |
| `memory.ts` | `MemoryFeedbackStore` for tests |

Rules:

- The sender is always the signed-in actor. A `senderUserId` or `status` in the request body is ignored, so a sender cannot write as someone else or skip the inbox.
- Any known role may send: student, guardian, reviewer or admin. No actor or an unknown role is refused with 401.
- The inbox and the reply need an enabled admin: student, guardian, reviewer, a disabled admin or no actor gets 403.
- `kind` is `bug`, `idea` or `other`. `message` and `reply` are trimmed, at least 5 and at most 2000 characters. Nothing is saved when a check fails.
- A sender reads only their own entries, newest first.
- One reply per entry. A second reply is refused with 409 and the first is kept, so a sender never silently loses what they read.
- The reply is saved with an audit line (`feedback.replied`, actor, target) in one store call. The audit line never holds the message or reply words.
- A reply carries `body`, `byUserId` and `at`, and moves the entry to `replied`.

Tests: `api/admin/tests/feedback.test.ts`.

## Schema

`api/admin/migrations/0001_feedback.sql` adds the `feedback` table, add-only and not run by the task. All other tables this module touches already exist in other modules:

- `users` belongs to `api/identity/` (also created by `medhora/migrations/0001_users_and_profiles.sql`).
- `item_reviews` and `releases` belong to `api/content/` (`api/content/migrations/0001_content.sql`).
- `audit_log` belongs to `api/shared/` (`api/shared/migrations/0001_shared.sql`).

## Running tests

From the repository root:

```sh
npm run test:admin
```

The root `test:unit` script runs this suite at the end.
