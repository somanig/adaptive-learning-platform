# Guardian, consent, export and deletion layer

This document covers the legacy Cloudflare/D1 guardian controls and the live MEDHORA Worker/Turso parent workspace. Firebase Authentication is used for sign-in only. Child-data authorization is checked server-side on every request.

## Migrations

The legacy D1 migrations are in the Wrangler folder, `cloudflare/migrations/`, and use numbers `0004` to `0006`:

- `0004_guardian_children.sql` — adds the `guardian` role to `users`, creates `child_profiles` and `guardian_children`, and adds a trigger that always creates the primary guardian link.
- `0005_guardian_consent.sql` — creates `consent_records` with the consent text version, grant timestamp, withdrawal timestamp and one active consent per child.
- `0006_guardian_deletion.sql` — creates `deletion_requests` and `deletion_audit`.

Apply the legacy files with the normal ordered Wrangler D1 migration process. Do not run ad hoc SQL against the live database.

The live MEDHORA Worker uses the ordered Turso migration set in `medhora/migrations/`. The parent dashboard adds `0008_learner_login_activity.sql` there to store minimal learner sign-in timestamps (no IP, device fingerprint, email or token). The normal MEDHORA deploy workflow applies it after the backup guard; coding tasks must not run it against the live database.

## Roles and family isolation

A guardian is a verified Firebase account with an enabled `users` row whose role is `guardian`. An administrator approves the role through the existing enrollment flow.

A child profile always has a `primary_guardian_uid` and a matching row in `guardian_children`. Every guardian endpoint checks that the signed-in guardian is linked to the requested child. A different family receives `404` for read, export, consent and deletion requests on that child.

## Endpoints

All endpoints require a verified Firebase bearer token and an enabled guardian role.

- `GET /api/guardian/children` — lists only the signed-in guardian's linked children, with current consent state and the current consent text version.
- `POST /api/guardian/children` — links a new child profile to the signed-in guardian. Body: `{ "displayName": "Synthetic Child A", "learnerUid": "optional-student-uid" }`. The optional student account must be an enabled `student` that is not already linked to another child profile.
- `GET /api/guardian/children/:childId` — reads one linked child profile and its consent history.
- `POST /api/guardian/children/:childId/consent` — records active consent with the consent text version and grant timestamp. Body: `{}` or `{ "consentTextVersion": "..." }`. The server default version is `sg-primary-maths-child-consent-v1`.
- `POST /api/guardian/children/:childId/consent/withdraw` — withdraws active consent and records the withdrawal timestamp. Further answer collection for a linked child is blocked with `403` while no active consent exists.
- `GET /api/guardian/children/:childId/export` — returns one JSON download with `Content-Disposition: attachment`. The payload contains only that child's profile, guardian links, consent records, attempts, progress rows and sign-in timestamps.
- `POST /api/guardian/children/:childId/deletion-requests` — creates a deletion request and performs the deletion in one D1 batch. It deletes the child profile, guardian links, consent records, attempts, sign-in history, progress and the linked student account. The completed request keeps no child identifier, and `deletion_audit` keeps only actor, timestamps and deleted row counts, not the deleted content.

## Parent dashboard

The live MEDHORA app (`medhora/src/components/GuardianDashboard.tsx`) provides a child-specific parent workspace with tabs for progress, strengths, topics needing practice, weekly activity and sign-in history. Progress is based on saved attempts and topic-level answer evidence, not a global ability score. Topic signals state their thresholds and are not permanent labels. The parent can link a child, grant or withdraw practice and analytics consent, export the child's data, or request deletion. Analytics are hidden until active `analytics` or `all` consent is present. The Worker records a minimal workspace sign-in timestamp when an authenticated learner opens or saves their profile; no IP address, device fingerprint, email or token is stored. These timestamps are included in guardian export and removed on child deletion. The legacy Cloudflare pilot page (`cloudflare/web/main.tsx`) retains its guardian controls.

Two actions ask before they happen. Withdrawing consent shows "Yes, stop practice" and "Keep practice on", and nothing is sent until the parent picks one. Deleting shows "Confirm delete". Turning consent on takes one click, because it removes no access.

The child's practice screen fails closed. A signed-in student sees the blocked screen whenever consent is not confirmed active, including while the check is still running and when the check cannot be read. The blocked screen names the next step, shows the child's link code when there is one, and offers "Check again"; it never shows a topic list or a question. A consent status already confirmed in the same session is kept through a short network failure, so a blip does not lock a child out mid-lesson.

## Checking that a request finished

Every export and delete writes one row first, so a request is never silent.

1. Read the request row by its id. `data_requests` in the live MEDHORA Worker, and `guardian_data_requests` in the new API module, hold `status`, `created_at` and `completed_at`. A finished request has `status = 'done'` and a non-empty `completed_at`. A request still `pending` past a few seconds did not finish, and `status = 'failed'` means the run was abandoned.
2. A finished delete has `learner_id = NULL` on its request row. That is on purpose: the request line keeps no child identifier. Use the id you were given, not the child id, to find it again.
3. Find the audit line with action `guardian.data_deleted`. It holds only the actor, the timestamps and the number of rows removed in each store. If the audit line is missing, the delete ran but was not audited, which is a defect to raise.
4. A finished export leaves `learner_id` in place, because the export is about that child. The download itself is the record of what was returned.

To confirm the child's records are actually gone, check each store for the child id and expect no rows: the practice sessions, practice attempts and misconception events, the mastery rows and the mastery applied-attempts ledger, the identity profile row, the guardian boundary profile, attempts and account rows, the consent rows and the guardian link rows. Audit lines are never deleted, so the audit table is the one place a delete request is still visible.

A repeat request for the same child is refused once the link is gone, and a repeat store delete removes nothing. Neither is an error.

## Tests

`tests/guardianPrivacy.test.ts` covers guardian role and child-link creation, cross-family read/export/consent/deletion denial, consent version and timestamp recording, withdrawal blocking collection, scoped JSON export, deletion with content-free audit, and guardian enrollment approval. Test data is synthetic only.
