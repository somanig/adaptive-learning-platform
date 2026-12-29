# Production Readiness and Release Runbook

**Assessment snapshot:** 29 December 2026 (SGT)  
**Repository:** `somanig/adaptive-learning-platform`  
**Current release scope:** P6 Singapore MOE Primary Mathematics — Standard and Foundation  
**Decision:** v0.1.0-alpha.1 source-only pre-release published; **NO-GO for hosted production release**  
**Working mode:** Public source alpha; synthetic-data development and adult-led evaluation only

This document is the current operational release snapshot. The P6 execution tracker remains the detailed work queue; this runbook defines the evidence required to move from repository CI to staging and then to a controlled release.

## 1. Current repository and CI state

| Item | Verified state |
|---|---|
| Main commit | `5883e1e8c1ccb84abcab514a2cc7fa1c4955dede` |
| Main Cloud CI | Run #1323, ID `52519906923`, success on release commit |
| P6 generation workflow | Run #4, ID `52515617608`, success |
| Release-preparation PR | #88 merged; exact-head CI #1322 passed |
| Main branch protection | Disabled; branch is unprotected |
| GitHub Releases | [v0.1.0-alpha.1 published](https://github.com/somanig/adaptive-learning-platform/releases/tag/v0.1.0-alpha.1) — source-only pre-release |
| Production deployment | Not evidenced |
| Live Firestore migration/rules deployment | Not performed |
| Real learner data | Not authorised; use synthetic profiles only |

Cloud CI #1323 ran on the exact current main release commit and passed. Earlier release gates also passed: #1314, #1319 and #1321. See the release notes for all run links. Cloud CI #1323 passed: frozen dependency install; P6 runtime regeneration and clean-artifact diff; duplicate-stem diagnostic; TypeScript typecheck; application verification suite; frontend and Node server production build; all TypeScript node:test suites; Playwright runner check; Chromium install; desktop/mobile browser smoke tests; Firestore Rules Emulator tests; legacy P6 draft audit; and P5/P6 authoring-batch validation.

CI is **CI-verified**, not staging-verified or production-deployed.

## 2. Product/content readiness

- P6 catalog: 14 Standard and 9 Foundation microtopics.
- Current runtime: 6,400 P6 Standard questions across 8 Standard microtopics (800 each).
- Missing runtime coverage: 6 Standard microtopics and all 9 Foundation microtopics.
- Foundation runtime bank: absent.
- Preserve exact authored internal difficulty 1–10 in server-only runtime metadata; student-facing levels remain Basic / Medium / Expert.
- Existing records are not to be deleted merely because the bank target is being reconciled.
- Before further generation, resolve the target mismatch: repository generator uses 20 questions per purpose per difficulty level (80 total per topic/level); product planning target is approximately 10–20 total per topic/level. Agree the distribution across guided practice, independent check, transfer and retention without reducing existing bank content.
- Generated content must pass deterministic arithmetic/evaluator checks, curriculum mapping, accepted-answer/unit/rounding checks, hint and worked-solution checks, duplicate/near-duplicate checks, and pathway-isolation checks. Quarantine ambiguous failures; do not silently publish them.
- Label generated content as original platform content, not MOE-authored or MOE-endorsed.

## 3. Architecture and deployment readiness

The active alpha implementation is React/Vite/TypeScript + Express/Node + Firebase Authentication/Firestore. ADR 0001 accepts this as the alpha and controlled-pilot implementation baseline; the original Cloudflare Pages/Workers + Hono + Supabase target is deferred, not silently erased. Cloud Run Singapore is the preferred future host, but is not deployed. See `docs/ARCHITECTURE_DECISIONS.md`.

The current repository includes:
- Firebase client configuration and Firestore rules/indexes.
- Server-side Firebase Admin integration with production startup checks.
- An API health route, request IDs, structured request logging, central error handling, CORS origin allowlisting, and a 64 KB JSON body limit.
- No verified production/staging hosting deployment or selected production origin; v0.1.0-alpha.1 is source-only.
- No verified backup/restore or rollback exercise.
- No rate-limit middleware was identified in the mounted server middleware; this remains a pre-staging blocker.
- `/api/health` is the liveness endpoint. PR #87 added `/api/ready`, which returns 503 in production when Firebase Admin is unavailable. This is CI-verified, not yet staging-verified.
- Production environment validation requires explicit Firebase identifiers and rejects the repository's development project. PR #87 now requires HTTPS for production `APP_URL` and adds regression coverage.
- The current `.env.example` documents Cloud Run ADC as one possible runtime mode, but that is not a deployment decision or evidence of a deployed service.

No live Firebase configuration should be pointed at the current development project for testing. Provision separate staging and production projects/databases. Cloud Run requires a linked Cloud Billing account; the free tier is not a no-billing guarantee. Do not deploy under the strict S$0/no-billing constraint.

## 4. Identity, guardian access and child protection

- Firebase token verification and server-side role resolution exist in code.
- Admin role requires a server-provisioned `admins/{uid}` marker; reviewer role is separately assigned.
- Firestore rules default-deny unmatched paths and constrain learner profiles to synthetic data.
- Emulator tests pass in CI, but do not prove deployed rules or real staging identities.
- Current learner ownership is based primarily on `ownerId`; a secure separate guardian-to-learner relationship has not been proven.
- Consent, privacy notice, data minimisation, retention/deletion, audit and incident response remain release gates.
- No real children's names, school identifiers, contact details, learning records, photos, voice or other personal data should be entered during current testing.
- Keep public registration and real learner-data onboarding disabled until staging and safeguarding gates pass.

## 5. Runtime answer/evaluator boundary

The repository is public by product-owner decision. Question and evaluator source files are visible to repository readers and must not be described as confidential. This is acceptable for an open-source practice platform, but not sufficient for high-stakes examination security.

At runtime, the student browser and pre-submission HTTP responses must not receive canonical answers, evaluator specifications, correct-option flags, hidden solutions or reviewer-only fields. The server must evaluate submissions authoritatively. Verify the built browser bundle and actual HTTP payloads, not only helper functions.

## 6. Mandatory release gates

### P0 — no release until complete
- [ ] All 23 P6 Standard/Foundation microtopics have validated runtime coverage and explicit pathway separation.
- [ ] Content audit reports topic × pathway × difficulty × purpose counts, duplicates, quarantined records and provenance.
- [ ] Internal difficulty 1–10 is preserved server-side and absent from student-facing payloads/UI.
- [ ] Student answer/evaluator boundary is verified from production build and real HTTP responses.
- [ ] Server-authoritative evaluation and learner-state transitions are tested.
- [ ] Real staging sign-in, verified email, role provisioning/revocation, guardian-child linking and cross-user isolation pass.
- [ ] Consent, privacy, retention/deletion, safeguarding and incident-response review is complete.
- [ ] Staging Firestore migration is idempotent, parity-checked and rollback-tested.
- [ ] Adult-led synthetic Standard and Foundation journeys pass end to end.

### P1 — before stable operation
- [ ] Formal architecture addendum and hosting decision approved.
- [ ] Isolated staging and production environments configured.
- [ ] HTTPS enforced; production startup fails closed on invalid configuration.
- [ ] Separate liveness and readiness endpoints.
- [ ] Rate limits, abuse protection, monitoring, alerting and redacted logs.
- [ ] Backup/restore, rollback and redeploy drills pass.
- [ ] Accessibility and mobile/desktop usability review complete.
- [ ] Open-source licence, contribution/security reporting and third-party notices published.
- [ ] Main branch protection requires passing Cloud CI.

## 7. Published source-only alpha

The public GitHub pre-release [v0.1.0-alpha.1](https://github.com/somanig/adaptive-learning-platform/releases/tag/v0.1.0-alpha.1) is published from main commit `5883e1e8c1ccb84abcab514a2cc7fa1c4955dede`. It is a source checkpoint only. It does not authorise child onboarding, real learner data, live migrations or production deployment.

## 8. Release procedure

1. Work on a dedicated feature branch; never commit unverified release changes directly to main.
2. Keep documentation and this runbook aligned with code changes and decisions.
3. Run all relevant deterministic validators locally or in cloud CI; do not rely on stale run results.
4. Open a PR and require CI on the exact final PR head.
5. Merge only when all required checks pass and generated artifacts are committed.
6. Verify the merge commit's own Cloud CI.
7. Deploy to isolated staging from the verified merge commit.
8. Run staging smoke tests and the full acceptance matrix; capture commit SHA, environment, run IDs and outcomes.
9. Confirm rollback and restore before enabling the approved audience.
10. Create a version tag and GitHub Release only after the release owner signs off on every P0/P1 gate relevant to the intended audience.
11. After deployment, verify health/readiness, sign-in, student delivery, server-side evaluation, logs, alerts and rollback availability.

## 9. Release status language

Use only these evidence labels:
- **Implemented** — code/content exists.
- **CI-verified** — automated checks passed on an exact commit.
- **Emulator-verified** — emulator test evidence exists.
- **Staging-verified** — tested against isolated hosted staging.
- **Production-deployed** — live deployment confirmed.
- **Independently reviewed** — documented review exists.

Never describe a successful build, generated `published` status, or emulator run as production readiness.


## 29 December 2026 — post-alpha P6 hardening checkpoint

- Current main merge commit: `d39931d558f769aa0161f40eb2d26e7e0c35708a`.
- PR #90 merged production readiness hardening: `/api/ready` now verifies a read-only Firestore connection, and CI tests the P6 public HTTP response plus absence of P6 question content from production browser assets.
- Exact PR-head CI #1330 passed. Main-merge CI #1331 was still running at the time of this document update.
- P6 remains NO-GO. Runtime question coverage is 8/14 Standard microtopics and 0/9 Foundation microtopics. Exact 1–10 difficulty metadata is preserved server-side but is not yet used for fine-grained selection. Guardian linkage is still synthetic/owner-only; no staging deployment, privacy/safeguarding sign-off, rate limits, monitoring, backup/restore or rollback evidence exists.
- The public source-only alpha release is still the only published release; it is not a hosted service. Do not onboard real learners or enter real learner information.

### Production API request limits

Production mode applies bounded, per-process IP request windows to API traffic.
Question evaluation, draft generation and generation-job processing have a
separate, lower limit. Health and readiness probes remain available. Responses
at the limit use HTTP 429 and include Retry-After.

The hosting environment must restrict direct access to the application behind
a trusted proxy and configure proxy headers correctly. Multiple instances need
a shared edge or gateway limiter to enforce a global budget. Validate the limits
and proxy configuration during staging load tests before release.
