# TASK-017 report

## Scope and source audit

The identity module ports the existing server-side authentication and authorization decisions into plain TypeScript behind `IdentityStore` and `TokenVerifier`. The final role set is deliberately narrowed to `student`, `guardian` and `admin` as TASK-017 specifies; legacy `reviewer` and `parent` values are not accepted.

Files read:
- `docs/AGENT_TASKS.md` (TASK-017)
- `docs/CODING_RULES.md`
- `docs/ARCHITECTURE.md` (§4.1, §5.3, §8 and Phase 2)
- `medhora/worker/index.ts` (Firebase token verification, bearer session extraction, enabled role lookup and admin check)
- `medhora/worker/guardian.ts` (guardian identity, active guardian-link and consent-link ownership checks)
- `medhora/worker/env.ts`
- `medhora/tests/auth.test.ts`
- `medhora/tests/guardian-worker.test.ts`
- `medhora/migrations/0001_users_and_profiles.sql`
- `medhora/migrations/0006_guardian.sql`
- `cloudflare/worker.ts` (Firebase token verification, bearer authentication, role checks and guardian-child lookup)
- `cloudflare/database.ts`
- `cloudflare/migrations/0004_guardian_children.sql`
- `cloudflare/migrations/0005_guardian_consent.sql`
- `cloudflare/migrations/0006_guardian_deletion.sql`
- `server/middleware/auth.ts` (bearer parsing, token failure handling and role guards)
- `server/lib/firebaseAdmin.ts` (verified token and authoritative server-side role resolution)
- `package.json`
- `.github/workflows/cloud-ci.yml`

The existing `api/shared/` module is present on main. This identity module does not copy or wrap it and does not currently depend on its helpers; it emits only generic no-store request errors.

## Files and line counts

Counts below are the current committed line counts. The report's own count is included. Only `api/identity/`, root `package.json` and the permitted CI workflow are changed.

| File | Lines |
|---|---:|
| api/identity/ports.ts | 35 |
| api/identity/memory.ts | 33 |
| api/identity/profileLookup.ts | 59 |
| api/identity/roleGuard.ts | 26 |
| api/identity/sessionRead.ts | 37 |
| api/identity/firebaseTokenVerifier.ts | 74 |
| api/identity/requestGuard.ts | 52 |
| api/identity/index.ts | 7 |
| api/identity/migrations/0001_identity.sql | 18 |
| api/identity/README.md | 35 |
| api/identity/tests/roleGuard.test.ts | 21 |
| api/identity/tests/profileLookup.test.ts | 53 |
| api/identity/tests/sessionRead.test.ts | 44 |
| api/identity/tests/requestGuard.test.ts | 45 |
| api/identity/tests/memory.test.ts | 27 |
| api/identity/tests/requestRoleEnforcement.test.ts | 29 |
| api/identity/REPORT.md | 86 |
| package.json | 71 |
| .github/workflows/cloud-ci.yml | 347 |
| **Total** | **1098** |

## Behaviour and tests

- Only student, guardian and admin roles are recognized; missing and unknown roles fail closed.
- Students can read only their own profile.
- Guardians can read only student profiles with an active guardian link whose guardian id matches the caller.
- Admin profile access is role-only.
- Session reads reject missing/malformed tokens, verifier failures, expired tokens, unverified email, future issue/auth times and invalid subjects.
- The Firebase verifier checks RS256, signing key id, issuer, audience, required claims, verified email and token time/subject constraints.
- Request guards ignore browser-supplied identity/role headers and return generic safe errors.
- The memory store returns defensive copies and records exact read keys for scope tests.

## Checks

- Source audit: completed.
- Isolated role, profile-scope, session, request-guard and memory-store tests: authored; not yet executed locally.
- No Firestore or Gemini imports under `api/identity/`: verified by source inspection.
- `npm install`: not run; this workspace provides GitHub repository operations, not a local checkout/runtime.
- `npm run test:identity`: not run locally for the same reason. The risky CI tier now invokes this script explicitly; the normal tier reaches it through `test:unit`.
- Existing unit suite and typecheck: not run locally.
- Pull-request CI: a fresh run is triggered for the latest commit; pending at report update, so no green result is claimed.
- Migration: file added only; not executed.
- Merge/deployment: not performed.

## Open items

- Wait for CI on the final PR head. Fix any typecheck or test failures and rerun CI before treating this task as complete.
- Production must inject a `TokenVerifier` that verifies Firebase signatures and claims; the included `FirebaseTokenVerifier` is the Firebase/Jose adapter.
- The legacy Vitest/SQLite auth and guardian integration tests also cover onboarding, consent, export and deletion. Their identity-specific assertions have been translated into isolated `node:test` cases; those non-identity route workflows remain in the legacy worker and were not moved into this module.
- This focused port is 688 lines including the root script wiring, below the task's approximate 2,000–3,000-line estimate. No code or repeated test blocks were added solely to inflate the count.
