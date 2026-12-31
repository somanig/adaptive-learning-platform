# TASK-017 report

## Scope and source audit

The identity module was built from the existing authentication and authorization paths, not from a generic role model. The port preserves server-side token verification, enabled-account lookup, fail-closed role checks, caller-scoped profile reads and active guardian-link ownership. TASK-017 narrows the final supported role set to student, guardian and admin; the legacy reviewer/parent aliases are deliberately not accepted.

Files read:
- `docs/AGENT_TASKS.md` (TASK-017)
- `docs/CODING_RULES.md`
- `docs/ARCHITECTURE.md` (§4.1, §5.3, §8 and Phase 2)
- `medhora/worker/index.ts` (Firebase token verification, bearer session extraction, enabled role lookup, admin role check and authenticated UID)
- `medhora/worker/guardian.ts` (guardian identity and active-link checks)
- `medhora/worker/env.ts`
- `medhora/tests/auth.test.ts`
- `medhora/tests/guardian-worker.test.ts`
- `medhora/migrations/0001_users_and_profiles.sql`
- `medhora/migrations/0006_guardian.sql`
- `cloudflare/worker.ts` (Firebase token verification, session authentication, role checks and guardian-child lookup)
- `cloudflare/database.ts`
- `cloudflare/migrations/0004_guardian_children.sql`
- `cloudflare/migrations/0005_guardian_consent.sql`
- `cloudflare/migrations/0006_guardian_deletion.sql`
- `server/middleware/auth.ts` (bearer parsing, token failure handling, role guards)
- `server/lib/firebaseAdmin.ts` (verified token and authoritative role resolution)
- `package.json`
- `.github/workflows/cloud-ci.yml`

## Files and line counts

Line counts are recorded for the committed branch contents. No files outside `api/identity/` and the root `package.json` are changed.

| File | Lines |
|---|---:|
| api/identity/ports.ts | 35 |
| api/identity/memory.ts | 37 |
| api/identity/profileLookup.ts | 57 |
| api/identity/roleGuard.ts | 21 |
| api/identity/sessionRead.ts | 39 |
| api/identity/firebaseTokenVerifier.ts | 69 |
| api/identity/requestGuard.ts | 53 |
| api/identity/index.ts | 6 |
| api/identity/migrations/0001_identity.sql | 17 |
| api/identity/README.md | 30 |
| api/identity/tests/roleGuard.test.ts | 22 |
| api/identity/tests/profileLookup.test.ts | 48 |
| api/identity/tests/sessionRead.test.ts | 39 |
| api/identity/tests/requestGuard.test.ts | 39 |
| api/identity/tests/memory.test.ts | 27 |
| api/identity/tests/requestRoleEnforcement.test.ts | 25 |
| api/identity/REPORT.md | 64 |
| **Total** | **571** |

## Checks

- Source audit: completed.
- Role set and unknown-role refusal: implemented and covered by tests.
- Student self-only access: implemented and covered by tests.
- Guardian active-link and caller-id match: implemented and covered by tests.
- Admin role-only guard: implemented and covered by tests.
- Missing, malformed, invalid and expired token refusal: implemented and covered by tests.
- Store read scoping: covered by in-memory store tests.
- Firestore/Gemini imports in `api/identity/`: none by source inspection.
- `npm install`: not run in this environment.
- `npm run test:identity`: not run locally; repository checkout/runtime package installation is not available through the connected GitHub file interface.
- Existing full unit suite: not run locally.
- CI on the pull request: pending at report creation; verify before considering the task complete.
- Migration: added only; not executed.

## Open items

- CI must run on the final PR head and be green. Any type/test issue found there must be fixed before the task is ready.
- A deployment integration must provide a `TokenVerifier` backed by the Firebase Admin SDK or the included Firebase JWT verifier. The module itself depends only on the port.
- The existing prototype tests are Vitest/SQLite Worker integration tests. Their auth and guardian authorization assertions have been ported into isolated `node:test` suites; the full route/database journey remains owned by the legacy worker and was not copied into this module because it exercises consent, export and deletion outside TASK-017's identity boundary.
