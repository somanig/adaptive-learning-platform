# Guardian, consent, export and deletion layer

This layer adds server-side guardian ownership and child-data controls to the Cloudflare Worker and D1 application. Firebase Authentication is still used for sign-in only. All child-data authorization is checked in the Worker against D1 on every request.

## Migrations

The migrations are in the existing Wrangler migration folder, `cloudflare/migrations/`, and use only numbers `0004` to `0006`:

- `0004_guardian_children.sql` — adds the `guardian` role to `users`, creates `child_profiles` and `guardian_children`, and adds a trigger that always creates the primary guardian link.
- `0005_guardian_consent.sql` — creates `consent_records` with the consent text version, grant timestamp, withdrawal timestamp and one active consent per child.
- `0006_guardian_deletion.sql` — creates `deletion_requests` and `deletion_audit`.
- `0008_learner_login_activity.sql` — stores minimal learner sign-in timestamps (no IP, device fingerprint, email or token).

Apply them with the normal ordered Wrangler D1 migration process. Do not run ad hoc SQL against the live database.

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

## Tests

`tests/guardianPrivacy.test.ts` covers guardian role and child-link creation, cross-family read/export/consent/deletion denial, consent version and timestamp recording, withdrawal blocking collection, scoped JSON export, deletion with content-free audit, and guardian enrollment approval. Test data is synthetic only.
