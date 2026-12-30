# Production readiness master gate — 30 December 2026

**Repository:** `somanig/adaptive-learning-platform`  
**Canonical branch:** `main`  
**Canonical live backend:** Cloudflare Workers / D1  
**Identity provider:** Firebase Authentication  
**Product scope for first controlled release:** Singapore Primary 6 Mathematics, Standard and Foundation  
**Release decision:** **NO-GO for real learner data, child accounts or public onboarding.**

This document is the operational source of truth for production readiness. It supersedes older estimates and status statements where they conflict. A green CI run, merged PR, successful build or live Worker URL is not production certification.

## 1. Verified engineering baseline

- Main commit at the start of this readiness programme: `767e2bc1bcf8ce2e579fae4ad708b2040570ef47`.
- Cloud CI for that exact main commit passed: [run #52672042974](https://github.com/somanig/adaptive-learning-platform/actions/runs/52672042974).
- The run includes typecheck, application verification, frontend/server builds, TypeScript tests, Cloudflare Worker bundle validation, desktop/mobile Playwright smoke tests, Firestore rules emulator tests, legacy P6 draft audit and question-authoring validation.
- P6 runtime artifact generation passed on the prior main checkpoint: [run #52671629248](https://github.com/somanig/adaptive-learning-platform/actions/runs/52671629248).
- PR #115's 2,400-draft hint-quality repair is merged. Those questions remain drafts and are not approved or released.
- PR #116's readiness-documentation reconciliation is merged.
- [PR #117](https://github.com/somanig/adaptive-learning-platform/pull/117) is the first current production-hardening change: layered Cloudflare rate limiting and API response security headers. It is pending exact-head CI and review.

## 2. Canonical architecture

- Cloudflare Worker `adaptive-p6-pilot` serves the live application API.
- Cloudflare D1 `adaptive-p6-pilot` is the authoritative application database for users, enrolment, content, reviews, releases, attempts and progress.
- Firebase Authentication verifies identity tokens; it is not a second production content or learner database.
- Do not migrate production records to Firestore or create a parallel Firebase/Firestore production data path.
- Do not apply D1 migrations or deploy code that depends on unapplied migrations before a recoverable restore point is verified.

## 3. Gate status

| Gate | Current status | Evidence required to close |
|---|---|---|
| Main branch CI | PASS on commit above; rerun after each merge | Exact-head CI green |
| Main branch protection | OPEN | Require PR, block force-push/deletion, require Cloud CI, resolve conversations |
| API rate limiting | IN REVIEW (PR #117) | CI pass, account-wide namespace uniqueness check, staging verification |
| API response security headers | IN REVIEW (PR #117) | CI pass and deployed-response verification |
| Authentication token verification | IMPLEMENTED in Worker; live end-to-end verification OPEN | Positive/negative tests on isolated staging |
| Server-authoritative roles | IMPLEMENTED for student/reviewer/admin; end-to-end verification OPEN | Role escalation and cross-account tests |
| Parent/guardian role and child linkage | NOT IMPLEMENTED in canonical D1 schema | Guardian identity, verified link, revocation, consent and access tests |
| Consent, privacy, retention and deletion | NOT RELEASE-READY | Approved policy, operational flows and verified deletion/export tests |
| D1 migration 0003 | Last inspected as unapplied; must recheck | Read-only live migration report, restore point, apply and verify |
| D1 backup/restore | NOT VERIFIED | Confirm Time Travel availability for this database, perform a non-production restore drill and document RPO/RTO |
| Worker/deployed-code parity | NOT VERIFIED | Record deployed version and prove it corresponds to reviewed source commit |
| P6 Standard content | PARTIAL; historical runtime report 8/14 only | Fresh repository and live D1 reconciliation; independent review and release of each topic |
| P6 Foundation content | NOT VERIFIED; historical runtime report 0/9 | Fresh repository and live D1 reconciliation; independent review and release of each topic |
| 2,400 additional P6 questions | DRAFT ONLY | Independent review of curriculum, mathematics and hint safety; no generated approval |
| Adaptive selection | INCOMPLETE | Learner-evidence-driven selection and explanation; current Worker `/api/next` uses ordinal progression |
| Student Learning Profile lifecycle | PARTIAL / NOT ACCEPTED | Evidence lifecycle, objective states, confidence/decay, explainability and tests |
| Parent learning summary | UI foundation only; canonical D1 guardian relationship absent | Verified parent-child permissions and synthetic end-to-end journey |
| AI tutor | NOT ACCEPTED FOR PRODUCTION | Provider safety, age-appropriate boundaries, grounding, answer-leak prevention, privacy and cost controls |
| Monitoring and incident response | NOT VERIFIED | Alerts, redacted logs, runbook, owner and incident exercise |
| Rollback and release operations | NOT VERIFIED | Reproducible tagged deployment and rollback drill |
| Accessibility and usability | Automated desktop/mobile smoke only | Keyboard/screen-reader review and moderated usability acceptance |
| Content review operations | Per-question independent review exists; batch operations incomplete | Reviewer assignment/progress tools that never fabricate approvals |
| P6 end-to-end release proof | NOT RUN against live staging | Two distinct reviewers per area, admin release, student delivery, withdrawal and denial after withdrawal |

## 4. Safety and content rules

1. Synthetic learner data only until every applicable identity, guardian, privacy and security gate is closed.
2. Do not invite children to test the current live service or enter real child names, school details, contact details, learning records, photos or voice.
3. Every released question must have two distinct reviewers in each of curriculum alignment, mathematical correctness and hint safety, bound to the exact content digest.
4. A request for changes must block release. Any review/content digest change must invalidate a prior release.
5. Generated questions, draft files, template mappings and CI checks are not human approval.
6. Do not describe the platform or its content as MOE-approved or MOE-endorsed.
7. Keep student-facing levels to Basic / Medium / Expert; internal difficulty values remain hidden.
8. Do not use a global intelligence score or student self-rating.

## 5. Required delivery sequence

### Phase A — protect the source and harden the API
- Merge PR #117 only after exact-head CI passes.
- Confirm rate-limit namespace IDs are unique within the Cloudflare account before deployment. Cloudflare Worker rate-limit counters are approximate and per location; do not represent them as strict global limits.
- Establish main branch rules: PR-only changes, required CI, no force-push or branch deletion, and conversation resolution.
- Extend read-only Cloudflare inspection to run after changes to Worker code, D1 migrations and Wrangler configuration. Report aggregate topic/release counts only; never query learner rows in a public CI log.

### Phase B — establish live service and recovery facts
- Re-run read-only live inspection and record Worker versions, D1 identity, migration history, table inventory and aggregate topic-release state.
- Verify Cloudflare D1 Time Travel availability for this exact database and plan. Cloudflare documentation describes automatic point-in-time recovery (7 days on Workers Free and 30 days on Workers Paid for supported D1 storage); verify that this database is on the supported storage subsystem before relying on it: [D1 Time Travel documentation](https://developers.cloudflare.com/d1/reference/time-travel/).
- Perform a restore drill into a separate non-production database. Do not restore over the live database during the drill.
- Record recovery point objective (RPO), recovery time objective (RTO), restore owner and rollback decision process.
- Only then review migration 0003 against the live schema, apply it in a controlled window and verify preservation of existing review decisions.

### Phase C — complete identity, guardian and privacy
- Add canonical D1 guardian role and a verified guardian-child relationship with explicit, revocable link and consent records.
- Enforce least privilege: a guardian sees only linked learner summaries; a learner cannot assign their own guardian or role.
- Implement account lifecycle, consent withdrawal, data export, retention expiry and deletion, including backups/logs and third-party processor boundaries.
- Add rate limits and abuse protection for authentication/enrolment, answers, reviews and administrative writes.
- Run synthetic cross-account, role-escalation, consent-withdrawal and deletion tests.

### Phase D — complete the learning product
- Reconcile the official P6 Standard/Foundation topic catalogue against source batches, generated runtime artefacts and live D1.
- Complete missing topic content and worked examples; validate mathematical solutions, age appropriateness, curriculum alignment, accessibility and hint safety.
- Review each question independently; release only after all six required reviewer decisions.
- Replace ordinal-only question progression with explainable evidence-driven selection using attempts, misconceptions, hints, retries, transfer and retention evidence.
- Complete provisional SLP lifecycle and parent summaries. Do not expose internal difficulty or unverified learner labels.
- Keep AI tutor disabled until safety, grounding, privacy, answer-leak and cost tests pass.

### Phase E — operational acceptance and restricted release
- Configure redacted logs, health/readiness monitoring, alerts, service owner and incident response.
- Verify staging/live deployment parity, tagged release, rollback and D1 restore.
- Run a complete synthetic student/reviewer/admin/guardian journey, including release and withdrawal.
- Complete accessibility and usability acceptance on supported desktop and mobile devices.
- Produce a signed release decision with evidence links for every gate. Only then consider a limited, adult-supervised, consent-based controlled pilot; public registration remains a separate decision.

## 6. Change control

- Every implementation item is a focused PR against `main`.
- Merge only after the exact PR head has passed all relevant CI checks.
- Update this document with implementation status and evidence after each merge.
- No production deployment, D1 migration, topic release or real learner-data operation is implied by merging code.
- The first controlled pilot is not the same as unrestricted production launch.

## 7. External technical references

- [Cloudflare D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)
- [Cloudflare Workers Rate Limiting API](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) — approximate, per-location counters; strict global limits need a different design.
- [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub repository rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)


## 8. Live Cloudflare/D1 read-only audit — 30 December 2026

Read-only inspection workflow [#52673089392](https://github.com/somanig/adaptive-learning-platform/actions/runs/52673089392) passed against the configured account. It confirmed the configured D1 UUID and Worker/database names match the repository's deployment configuration. The inspection performed no database writes and did not read learner rows or personal data.

### Live D1 facts observed

- Database: `adaptive-p6-pilot`; UUID `461b53d6-5c16-416f-befe-2c415d845cf7`.
- Created 29 December 2026; 12 tables; reported size 51,605,504 bytes.
- Read replication disabled; reported region APAC.
- Last-24-hour platform metrics at inspection: 1,702 read queries, 237 write queries, 139,605 rows read and 36,556 rows written. These are aggregate platform counters, not a classification of learner activity.
- Wrangler reports `0003_independent_reviewers.sql` under **Migrations to be applied**. It remains unapplied. Do not deploy Worker code requiring the new reviewer key until recovery and migration order are proven.
- Aggregate D1 topic query: **23 topics, 0 currently released topics, 8,800 declared questions**. This is a live D1 count, not evidence that 8,800 questions are complete, approved or learner-accessible.
- The prior historical repository runtime report of 8/14 Standard and 0/9 Foundation is not the same metric as the live D1 topic count. Reconcile source catalogue, runtime artifacts, and D1 rows before declaring coverage.
- The latest listed Worker deployment was created 29 December 2026 at 19:38 UTC, with version `af0be4ec-75f3-49b1-9638-f75dd4eabc0e` serving 100%. The inspection did not establish which source commit produced that version. Deployment parity is still OPEN.
- The inspection's D1 queries all reported zero rows written. No migration, seed, release, deployment or restore was performed.

### Recovery status

The D1 metadata output did not expose the storage `version` field, so Time Travel support is not yet confirmed for this exact database. The read-only inspection workflow is being extended to run `wrangler d1 time-travel info`, which retrieves a current bookmark without changing data. A successful bookmark check still does not replace a separate restore drill or a documented recovery procedure.

Cloudflare's D1 documentation states that Time Travel is automatic for supported production-storage D1 databases and provides 7 days of point-in-time recovery on Workers Free or 30 days on Workers Paid. Support depends on the database using the production storage subsystem; verify with the Time Travel command before relying on it: [Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/). Do not run `wrangler d1 time-travel restore` against the live database as part of a test; restore is destructive.

### Immediate consequences

1. The live database has 23 topic records but **zero released topics**. There is no basis to enable student delivery of live content.
2. The independent-review migration is still pending. Preserve existing records and verify a recovery point before any schema change.
3. The Worker version is not yet tied to a Git commit. Add a deployment build identifier and record it on each controlled deployment before asserting source parity.
4. Current CI and source code are not enough to declare the live platform production-ready. Real learner access remains NO-GO.
