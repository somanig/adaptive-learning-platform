# Architecture Decision Record 0001 — Firebase/Express baseline for the source-only alpha (superseded)

- **Status:** Historical decision for v0.1.0-alpha.1 only; superseded for the live platform and all forward P6 development by ADR 0002 (accepted 30 December 2026).
- **Date:** 29 December 2026
- **Decision owners:** Product owner and project maintainer
- **Related workspaces:** WS01 Architecture; WS05 Backend, Database & Login; WS08 Testing, Security & Child Protection; WS09 Deployment, Hosting & Mobile Apps; WS10 Cost, Operations & Sustainability.
- **Supersedes:** This ADR was the temporary implementation addendum to WS01 for the source-only alpha. ADR 0002 now supersedes its backend choice for the live platform and forward P6 work. The original record is retained for history.

## Current authority

**ADR 0002 is the controlling architecture decision for the live platform and all forward P6 production development.** Cloudflare Workers / D1 is canonical; Firebase Authentication may provide identity tokens; Firestore is not a parallel production data store. This ADR 0001 describes the earlier source-only alpha implementation and must not be used to select or change the live backend.

## Context

The original WS01 architecture target was React/Vite/TypeScript with Cloudflare Pages/Workers + Hono and Supabase. The working repository has evolved into React/Vite/TypeScript, an Express/Node API, Firebase Authentication and Firestore, Firebase Admin, and a server-served Vite production build. The codebase, Firestore rules, emulator suite, CI and runtime question-bank boundary are already built around this implementation.

A wholesale migration to Cloudflare/Hono/Supabase immediately before the first release would create a second major implementation project, duplicate validation work, increase cost and delay the P6 learning product. The alpha is a source release and does not need a production host.

## Decision

1. **Historical decision:** adopt the then-current Firebase/Express stack for the v0.1.0-alpha.1 source-only release. This decision does not govern the live platform or forward P6 work after ADR 0002.
   - Frontend: React, Vite and TypeScript.
   - API/runtime: Express on supported Node.js LTS.
   - Identity: Firebase Authentication, with server-side Firebase Admin token verification and server-provisioned elevated roles.
   - Data: Firestore with explicit database ID, default-deny rules, least-privilege service identity and emulator-backed rules tests.
   - Production frontend delivery: Express serves the built Vite `dist` output from the same origin as `/api` to avoid unnecessary cross-origin complexity.
2. **Historical constraint:** the alpha decision deferred a Cloudflare/Hono/Supabase migration. ADR 0002 later selected the existing Cloudflare Workers / D1 platform as canonical for live operation. Do not interpret this historical paragraph as a prohibition on current Cloudflare/D1 development.
3. **Cloud Run is the preferred hosting candidate, not an approved deployment.** The existing server can serve both the static frontend and API, and Cloud Run supports an attached service account for Firebase Admin ADC. Singapore region `asia-southeast1` is the initial candidate, subject to confirming Firestore database location and latency.
4. **Do not deploy to Cloud Run under the strict S$0/no-billing constraint.** Cloud Run requires a linked Cloud Billing account and Firebase identifies Cloud Run as unavailable on the Spark plan. Cloud Run has a monthly free usage tier, but that is not the same as a no-billing/no-charge guarantee; any Blaze/Google Cloud use can incur overage. The product owner must explicitly accept billing exposure before provisioning.
5. **For v0.1.0-alpha.1, publish a source-only GitHub pre-release.** Do not deploy a public service, enable public registration, point at the existing development Firebase project, run migrations, or accept real learner data.
6. **Keep the development Firebase project isolated.** A separate staging project and database must be provisioned before live authentication, Firestore persistence, migration, guardian access, or staging testing. Production must be a separate project from both development and staging.
7. **No license is added in this alpha.** The repository is public, but public visibility is not an open-source licence. Add a licence only after code/content provenance, generated content rights and third-party notices are reviewed and the product owner selects the licence.

## Trade-offs accepted

- **Less migration work now:** the existing implementation can be stabilised and tested instead of rewriting the backend.
- **Vendor coupling:** Firebase Auth/Firestore and Cloud Run create Google Cloud coupling. This is accepted temporarily to reduce delivery risk.
- **Billing requirement:** Cloud Run cannot satisfy strict no-billing Spark usage. Deployment is deferred until a billing decision and cost controls exist.
- **No live app URL in this release:** a source release is useful for traceability and collaboration, but it is not a hosted product that children can sign into.
- **Incomplete curriculum:** only 8 of 14 P6 Standard microtopics have runtime questions; 6 Standard and all 9 Foundation microtopics are absent. The alpha is explicitly a technical preview, not complete P6 coverage.
- **Open source exposure:** the public repository exposes question and evaluator source. Runtime DTO/API isolation still matters, but the product must not rely on answer secrecy for high-stakes assessments.

## Conditions before hosted staging

- Separate staging Firebase project and Firestore database.
- Explicitly configured verified email/auth providers and server-side role provisioning.
- Guardian-to-learner relationship model, consent and least-privilege access verified with multiple test identities.
- Production HTTPS origin and dependency-aware readiness checks.
- Rate limiting/abuse controls, structured redacted logs, alerting and budget controls.
- Firestore rules deployment tested against staging, idempotent migration and rollback.
- Backup/restore and recovery drill.
- No real child data until privacy, consent, retention/deletion, safeguarding and incident response gates pass.

## Conditions before production release

All P0/P1 gates in [P6 Production Readiness Execution](P6_PRODUCTION_READINESS_EXECUTION.md) and [Production Release Runbook](PRODUCTION_RELEASE_READINESS_2026-12-29.md) must pass. A source-only alpha does not waive those gates.

## Official pricing references checked 29 December 2026

- [Firebase pricing plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans): Spark has no payment method requirement, but paid Google Cloud services such as Cloud Run are unavailable; linking billing upgrades the project to Blaze. Budget alerts are not hard spending caps.
- [Cloud Run pricing](https://cloud.google.com/run/pricing): pay-per-use with free usage quotas, including Singapore as a supported region; usage beyond the free tier is chargeable.

## Review trigger

This ADR is superseded for live and forward P6 architecture. Refer to ADR 0002 for current architecture decisions. Reopen ADR 0001 only if the project explicitly decides to revive Firebase/Express as a separate supported product or environment.