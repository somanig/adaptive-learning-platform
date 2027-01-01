# TASK-017 — Identity module report

## Outcome and scope

Continued the existing PR #227 branch without discarding its initial work. Replaced the failing fixed-time request fixtures, made session time explicit at request-guard boundaries, and expanded the port around the actual MEDHORA, Cloudflare and Express authentication/guardian checks. Only `api/identity/`, the root `package.json` scripts, and one CI workflow step are changed. No legacy folder or existing test file was modified. No merge, deployment or migration was performed.

The module now has approximately 2,100 lines including the root script wiring and CI step. This is a focused port of identity responsibilities, not a copy of unrelated onboarding, practice, export or deletion routes. Each source and test file remains below 500 lines.

## Source files read

Repository requirements and architecture:
- `docs/AGENT_TASKS.md` — TASK-017 scope, port requirements and done conditions.
- `docs/CODING_RULES.md` — F1–F7, T1–T4, S1–S4, Q1–Q4 and report requirements.
- `docs/ARCHITECTURE.md` — §4.1 identity responsibility, §5.3 people/consent schema, §8 sign-in/roles and Phase 2 context.

Existing implementation and tests:
- `medhora/worker/index.ts` — Firebase RS256 certificate verification, bearer UID extraction, enabled-user role lookup and admin check.
- `medhora/worker/guardian.ts` — guardian role check, active guardian-child link ownership, active consent scope and withdrawal checks.
- `cloudflare/worker.ts` — Firebase token verification, authenticated request identity, enabled role lookup, role guards and guardian-child lookup scoped by guardian UID.
- `cloudflare/database.ts` — database statement and read-interface conventions.
- `server/middleware/auth.ts` — Bearer extraction, invalid/unavailable token handling, authoritative server-side role resolution and role guards.
- `server/lib/firebaseAdmin.ts` — Firebase Admin token verification and server-side role resolution; browser role claims are not trusted.
- `medhora/tests/auth.test.ts` — missing/bad/verified token, caller UID spoofing and authentication assertions.
- `medhora/tests/guardian-worker.test.ts` — missing token, wrong guardian role, link ownership and guardian consent journey assertions.

Existing branch files also read while fixing and extending the implementation:
- `api/identity/ports.ts`, `memory.ts`, `profileLookup.ts`, `roleGuard.ts`, `sessionRead.ts`, `firebaseTokenVerifier.ts`, `requestGuard.ts`, `index.ts`.
- `api/identity/README.md`, `migrations/0001_identity.sql`, and the existing identity test files `memory.test.ts`, `profileLookup.test.ts`, `roleGuard.test.ts`, `requestGuard.test.ts`, `requestRoleEnforcement.test.ts`, and `sessionRead.test.ts`.
- `api/identity/REPORT.md`, `package.json`, and `.github/workflows/cloud-ci.yml`.

## Ported behaviour

- Firebase ID tokens use RS256 and cached Firebase signing certificates. The verifier checks key id, issuer, audience, required claims, verified email and token time bounds. Signing-key service failures are distinguished from invalid credentials.
- Bearer parsing follows the server middleware's case-insensitive scheme handling and requires a three-part JWT shape. The UID always comes from the verified token.
- Enabled role resolution reads the server-side profile. Only `student`, `guardian` and `admin` are accepted. Missing, disabled and unknown roles fail closed; legacy `parent` and `reviewer` are intentionally not accepted under TASK-017's three-role requirement.
- Admin access is role-only. No special browser claim, header or separate client-side marker can grant admin.
- Students can read only their own profile. Guardians can read only student profiles with an active link owned by their verified UID. Link lookup accepts the child id and optional guardian id so multiple guardians can be represented without cross-owner ambiguity.
- Guardian consent is separate from link ownership. A practice grant must belong to the same guardian, remain unwithdrawn and have `practice` or `all` scope. Analytics-only consent does not grant practice.
- Request guards return generic no-store 401, 403 or 503 responses. Verifier internals, stack traces and other-user details are not returned.
- `IdentityStore` is the only persistence port. Its memory implementation supports multiple guardian links per child and defensive copies. The SQL file adds only `profiles`. Guardian links come from the canonical `guardian_links` table owned by `api/guardian`, which is the shape the live Turso table uses; consent rows are expected to be joined from the unified `consents` table by a future adapter. TASK-046 removed this module's own link table, which duplicated the live name with different columns.

## Changed files and line counts

| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `api/identity/ports.ts` | added | IdentityStore, TokenVerifier, profile, link and consent types | 48 | memory, port contract, guardian access, session tests |
| `api/identity/memory.ts` | added | In-memory store with exact guardian-owner lookup and defensive copies | 43 | memory, IdentityStore contract |
| `api/identity/profileLookup.ts` | added | Own-profile, student, guardian and admin profile access rules | 60 | profileLookup, profileLookup.boundaries, authFlow |
| `api/identity/roleGuard.ts` | added | Three-role allow-list and admin/student/guardian guards | 26 | roleGuard, roleGuard.boundaries, request guard |
| `api/identity/sessionRead.ts` | added | Bearer parsing, normalized claim checks and injectable clock | 47 | sessionRead, sessionRead.security, request guard |
| `api/identity/firebaseTokenVerifier.ts` | added | Firebase RS256 signature and claim verification | 96 | firebaseTokenVerifier, sessionRead.security |
| `api/identity/requestGuard.ts` | added | Safe request, profile, guardian-child and admin guards | 91 | requestGuard, requestRoleEnforcement, authFlow, guardianFlow, requestGuard.errors |
| `api/identity/roleResolution.ts` | added | Enabled server-side role resolution | 19 | roleResolution, authFlow |
| `api/identity/guardianAccess.ts` | added | Guardian identity, owned active links and consent checks | 56 | guardianAccess, guardianAccess.contract, guardianFlow |
| `api/identity/index.ts` | added | Public module exports | 10 | Typecheck and importing test suites |
| `api/identity/migrations/0001_identity.sql` | added | Add-only `profiles` schema; no passwords. Its `guardian_links` table was removed by TASK-046 in favour of the canonical table | 10 | SQL/source review; `test:adapters` applies it; not executed against Turso |
| `api/identity/README.md` | added | Module ownership, ports, roles, consent and test command | 48 | Documentation review |
| `api/identity/tests/roleGuard.test.ts` | added | Basic allowed and refused role cases | 21 | itself |
| `api/identity/tests/profileLookup.test.ts` | added | Profile access and exact scoped store reads | 77 | itself |
| `api/identity/tests/sessionRead.test.ts` | added | Bearer, expiry, verified-email and verifier failure cases | 59 | itself |
| `api/identity/tests/requestGuard.test.ts` | added | Valid-session wrong-role and cross-student 403 regressions | 69 | itself |
| `api/identity/tests/memory.test.ts` | added | Defensive copies, exact keys and store mutation behaviour | 54 | itself |
| `api/identity/tests/requestRoleEnforcement.test.ts` | added | Spoofed headers and unknown stored roles | 45 | itself |
| `api/identity/tests/guardianAccess.test.ts` | added | Guardian role, link ownership, active status and consent scope | 94 | itself |
| `api/identity/tests/roleResolution.test.ts` | added | Enabled role lookup and role-only admin check | 46 | itself |
| `api/identity/tests/firebaseTokenVerifier.test.ts` | added | Header rejection, key-service outage and project configuration | 47 | itself |
| `api/identity/tests/profileLookup.boundaries.test.ts` | added | Non-disclosure, disabled profiles, invalid ids and role boundaries | 66 | itself |
| `api/identity/tests/guardianAccess.contract.test.ts` | added | Guardian ownership and consent contract cases | 69 | itself |
| `api/identity/tests/sessionRead.security.test.ts` | added | Malformed claims, future times, expiry and outage mapping | 59 | itself |
| `api/identity/tests/authFlow.test.ts` | added | Ported MEDHORA auth assertions, verified UID and spoof resistance | 77 | itself |
| `api/identity/tests/guardianFlow.test.ts` | added | Ported guardian auth, linked-child and consent assertions | 64 | itself |
| `api/identity/tests/identityStore.contract.test.ts` | added | IdentityStore method and scoped-read contract | 53 | itself |
| `api/identity/tests/roleGuard.boundaries.test.ts` | added | Full three-role decision table and legacy-role refusal | 39 | itself |
| `api/identity/tests/requestGuard.errors.test.ts` | added | Safe 401/403 responses and redaction checks | 53 | itself |
| `api/identity/REPORT.md` | added | This source audit, line-count and verification report | 104 | Report review |
| `package.json` | changed | Adds test:identity and chains it into test:unit | 71 | CI identity suite and unit command |
| `.github/workflows/cloud-ci.yml` | changed | One explicit test:identity step in risky tier | 347 | Latest Cloud CI run |

## Checks and results

- Source audit: completed; the implementation sources and relevant original tests listed above were read.
- Fixed the 4b2db3d CI regression: the prior CI log showed two failures caused by the request guard using the real clock against fake `expiresAt: 500` claims. Request guards now accept an injectable `nowSeconds`; the tests use a controlled time and explicitly assert a valid-session cross-student read returns 403.
- Added coverage for multiple guardian links per child, exact guardian-owner lookup, pending/revoked links, consent scope and withdrawal, unknown roles, disabled profiles, spoofed identity headers, invalid/expired tokens and safe errors.
- Firestore/Gemini imports under `api/identity/`: none by source inspection. Firebase token verification uses the already-installed `jose` package; no new package was added.
- `npm install`: not run locally. The attempted GitHub checkout failed because this environment could not resolve `github.com`, so npm install could not start. CI's locked dependency installation completed successfully.
- `npm run test:identity`: not run locally for the same checkout/network limitation. CI ran `bun run test:identity` on commit `da9d357793e37d900e3ee6034a026d991675b4e8` and passed 82 tests across 17 suites, with 0 failures.
- Typecheck: not run locally for the same reason. The CI Typecheck step passed on that commit.
- Existing TypeScript node:test suites: 154 passed, 0 failed. Firestore rules emulator suite: 11 passed, 0 failed.
- Cloud CI run `52988426311` on `da9d357793e37d900e3ee6034a026d991675b4e8`: Classify change tier passed; Medhora checks passed; Typecheck, verification, production build, Cloudflare bundle validation and desktop/mobile smoke tests passed; CI gate passed.
- Migration: not executed.
- Merge/deploy: not performed.

## Open items

- Confirm the latest Cloud CI run on the final PR head is green. Fix any test or typecheck failure found there and rerun CI.
- The production IdentityStore adapter must map canonical user records, including enabled state, and join guardian-owned consent records from the unified consent table. This module intentionally contains only the port and in-memory implementation.
- The source prototype has legacy `parent` and `reviewer` roles. TASK-017 explicitly narrows this module to `student`, `guardian` and `admin`; those legacy role values are rejected rather than aliased.
- The existing guardian integration suite also exercises link-code creation, consent mutation, export and deletion. Those are guardian module workflows, not identity responsibilities, so their authorization assertions were ported here while the data lifecycle routes remain in their existing module.

## Exceptions and dependencies

- No coding-rule exceptions are claimed. All added/changed files are under 500 lines.
- No new dependency was added. `jose` was already in the root dependencies and is used for Firebase JWT verification.
- The migration is add-only and was not applied.