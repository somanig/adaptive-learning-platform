# Production readiness master gate — 30 December 2026

**Repository:** `somanig/adaptive-learning-platform`  
**Canonical branch:** `main`  
**Canonical live backend:** Cloudflare Workers / D1  
**Identity provider:** Firebase Authentication  
**Product scope for first controlled release:** Singapore Primary 6 Mathematics, Standard and Foundation  
**Release decision:** **NO-GO for real learner data, child accounts or public onboarding.**

This document is the operational source of truth for production readiness. It supersedes older estimates and status statements where they conflict. A green CI run, merged PR, successful build or live Worker URL is not production certification.

## 1. Verified engineering baseline

- Main commit before the latest hardening merge: `d0a5eef3e3d9522e7cc9a0cab4999d6438817cf8`.
- PR #119 merged to `main` as `f6ade8e648c33a5a10cb4b280c8d9f66b790ff35`. Its exact-head Cloud CI passed: [run #52673441625](https://github.com/somanig/adaptive-learning-platform/actions/runs/52673441625).
- Main-branch Cloud CI and live read-only inspection were triggered for the new `main` commit; at the time of this update they were still running: [CI #52674380859](https://github.com/somanig/adaptive-learning-platform/actions/runs/52674380859), [inspection #52674380985](https://github.com/somanig/adaptive-learning-platform/actions/runs/52674380985).
- The run includes typecheck, application verification, frontend/server builds, TypeScript tests, Cloudflare Worker bundle validation, desktop/mobile Playwright smoke tests, Firestore rules emulator tests, legacy P6 draft audit and question-authoring validation.
- P6 runtime artifact generation passed on the prior main checkpoint: [run #52671629248](https://github.com/somanig/adaptive-learning-platform/actions/runs/52671629248).
- PR #115's 2,400-draft hint-quality repair is merged. Those questions remain drafts and are not approved or released.
- PR #116's readiness-documentation reconciliation is merged.
- [PR #119](https://github.com/somanig/adaptive-learning-platform/pull/119) is merged. It adds per-IP, per-user and per-user-write Cloudflare rate limits plus baseline API response security headers. Exact-head CI passed; deployment and live-response verification remain OPEN.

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
| Main branch protection | NOT VERIFIED / LIKELY OPEN | GitHub rulesets API returned an empty list; classic branch-protection read was denied to the connected GitHub integration (403). Repository owner must verify in Settings and enable PR-only, required CI, no force-push/deletion, and conversation resolution |
| API rate limiting | IMPLEMENTED IN SOURCE (PR #119); deployment OPEN | Exact-head CI passed; confirm namespace IDs are unique account-wide and verify throttling in isolated staging |
| API response security headers | IMPLEMENTED IN SOURCE (PR #119); deployment OPEN | Verify headers against deployed responses in isolated staging |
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
- PR #119 is merged after exact-head CI passed. Do not deploy its bindings until the namespace IDs are confirmed unique and the deployment plan is reviewed.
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

The D1 metadata output did not expose the storage `version` field. The follow-up read-only inspection successfully ran `wrangler d1 time-travel info` and returned a current bookmark (recorded in restricted CI logs). This confirms that the command is supported for the configured database. The bookmark is not itself a backup export and does not replace a separate restore drill or a documented recovery procedure.

Cloudflare's D1 documentation states that Time Travel is automatic for supported production-storage D1 databases and provides 7 days of point-in-time recovery on Workers Free or 30 days on Workers Paid. Support depends on the database using the production storage subsystem; verify with the Time Travel command before relying on it: [Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/). Do not run `wrangler d1 time-travel restore` against the live database as part of a test; restore is destructive.

### Immediate consequences

1. The live database has 23 topic records but **zero released topics**. There is no basis to enable student delivery of live content.
2. The independent-review migration is still pending. Preserve existing records and verify a recovery point before any schema change.
3. The Worker version is not yet tied to a Git commit. Add a deployment build identifier and record it on each controlled deployment before asserting source parity.
4. Current CI and source code are not enough to declare the live platform production-ready. Real learner access remains NO-GO.


## 9. Updated main and live inspection — 30 December 2026

### Source and CI

- PR #119 (layered API rate limits and response security headers) merged to `main` at `f6ade8e648c33a5a10cb4b280c8d9f66b790ff35`.
- PR #119 exact-head Cloud CI passed: [run #52673441625](https://github.com/somanig/adaptive-learning-platform/actions/runs/52673441625). The run completed the typecheck, application verification, frontend/server build, TypeScript node tests, Cloudflare Worker bundle build and validation, desktop/mobile browser smoke tests, Firestore rules emulator tests, legacy P6 draft audit and authoring batch validation.
- The new main-branch CI run [#52674380859](https://github.com/somanig/adaptive-learning-platform/actions/runs/52674380859) had passed source generation, committed-artifact verification, duplicate-stem diagnostics, typecheck, application verification, builds and TypeScript tests. Browser/emulator/content audits were still in progress when this document was updated. Do not call the latest main CI fully green until this run completes successfully.
- The latest live read-only inspection [#52674380985](https://github.com/somanig/adaptive-learning-platform/actions/runs/52674380985) completed successfully on this main commit.

### D1 Time Travel evidence

- `wrangler d1 time-travel info adaptive-p6-pilot` succeeded against the configured live D1 database and returned a bookmark. This confirms Time Travel information is available through Wrangler for this database.
- The bookmark is intentionally retained only in restricted CI logs, not copied into this public repository document.
- No restore was attempted. No backup was exported. No RPO/RTO or restore drill has been established.
- **Status change:** Time Travel command availability is now VERIFIED; backup/restore readiness remains NOT VERIFIED.

### Latest live data checks

- Database identity remains `adaptive-p6-pilot`, UUID `461b53d6-5c16-416f-befe-2c415d845cf7`.
- Database size remains approximately 51.6 MB.
- Last-24-hour aggregate query counters at the new inspection: 1,702 reads and 237 writes; rows read 139,686 and rows written 36,556. These are aggregate counters only and do not identify individual learners.
- Migration `0003_independent_reviewers.sql` is still unapplied.
- Live topic query remains **23 topics, 0 released topics, 8,800 declared questions**. There is no live student content release.
- Worker deployment history continues to show the version deployed on 29 December. It is not proven to correspond to the current main commit; deployment provenance remains OPEN.

### Rate-limiting caveats

- The merged Worker uses IP, authenticated-user and authenticated-user-write limiters (240, 120 and 30 events per 60-second window respectively).
- Cloudflare documents these counters as approximate and location-scoped. They are a useful abuse-control layer, not a strict global quota.
- Wrangler config declares namespace IDs `9026123001`, `9026123002` and `9026123003`. Cloudflare documentation requires each ID to be unique within the account; the connected read-only inspection did not enumerate every Worker binding in the account, so cross-Worker uniqueness is not independently verified. Keep deployment blocked until an account-level review confirms these IDs are unused elsewhere or replace them with IDs confirmed unused.
- No Worker deployment or binding change was made by this merge.

### Updated decision

The source-hardening PR is merged and its exact-head CI passed. Time Travel availability is confirmed. The platform remains **NO-GO** for real learner data and child onboarding because the live database has zero released topics, the independent-review migration is pending, guardian/consent/privacy workflows are incomplete, restore recovery is untested, and deployment provenance is unverified.


### GitHub repository governance check

- The GitHub Rulesets endpoint returned an empty array for this repository.
- Reading classic branch protection for `main` returned HTTP 403 (the connected GitHub integration lacks the required administration permission). Therefore branch protection is **not verified**, rather than conclusively absent.
- A repository owner should inspect Settings → Branches / Rulesets and enforce pull-request-only changes, required Cloud CI, conversation resolution, no force-push and no branch deletion.


## 10. P6 content and source audit — 30 December 2026

The corrected legacy audit is merged in PR #121. Its exact-head Cloud CI passed: [run #52675237175](https://github.com/somanig/adaptive-learning-platform/actions/runs/52675237175).

### Verified source-batch findings

- The audit found **80 legacy-named source files containing 6,400 questions** across eight P6 topic folders.
- There are **zero duplicate legacy question IDs** in those folders.
- All eight folders are now correctly identified as **canonical source aliases**: their ten level batches map to the canonical topic IDs used by the P6 generator.
- There are **zero genuinely missing canonical topics** in this eight-folder alias set.
- There is no separate canonical folder copy for these pairs, so a field-by-field legacy-versus-canonical comparison cannot be performed. All eight folders remain preserved and non-archivable. No content was deleted or changed by the audit.
- This does not prove that all questions are mathematically correct or educator-approved; the source content remains subject to independent review.

### Current generation and draft validation

From the exact-head PR #121 CI run:

- P6 runtime generation: **8 topics, 1,600 source questions, 1,600 generated runtime records passed deterministic publication filters**. This is generated runtime evidence, not evidence of educator approval or a live D1 release.
- The generated release-evidence artifact lists **0 approved topics** and 8 technical-preview topic digests. Therefore the 1,600 generated records are technical-preview artifacts only; no P6 topic has the two-reviewer curriculum/mathematics/hint-safety approval required for production release.
- Duplicate-stem diagnostic: **390 files, 21,600 questions, 21,600 unique normalized prompts, zero duplicate prompt groups**.
- Draft-bank validator: **230 files, 8,800 questions checked, status PASS**. The 10 internal difficulty levels and four purpose categories are validated; P6 runtime output remains 16–20 questions per level overall, not 20 per purpose.
- P6 source batches preserve 80 candidates per level for the older batches, while the runtime volume policy selects 16–20 questions per internal level. Newer 16–20-candidate batches preserve balanced 4–5-per-purpose content.
- Student-facing bands remain Basic / Medium / Expert; internal 1–10 difficulty is not exposed.
- Passing deterministic checks does not substitute for independent human review or release approval.

### Coverage interpretation

- The source generator maps all **23 official P6 Standard/Foundation topics** to templates, but only **8 topics** currently have complete source batches that generated runtime records in this CI run.
- The other 15 template mappings are not proof of authored content or learner delivery.
- The live D1 database remains **23 topic records, 0 released topics, 8,800 declared questions** as of the latest read-only inspection. No topic is currently eligible for live student delivery from that database.
- The 1,600 generated runtime records, 8,800 draft-bank candidate records and 8,800 D1 declared question count are three different measures and must not be added together or treated as a single approved question total.

### Main CI after PR #121

- Main commit: `05821c90e6bdd69a3272fa227306714aca0af9e6`.
- Main CI run [#52675620356](https://github.com/somanig/adaptive-learning-platform/actions/runs/52675620356) completed successfully on the exact main SHA. It passed source generation and committed-artifact checks, duplicate-stem diagnostics, typecheck, all 64 application verification checks, all TypeScript node:test suites, frontend/server builds, Cloudflare Worker bundle validation, desktop/mobile Playwright smoke tests, Firestore rules emulator tests, the legacy P6 source audit and P5–P6 draft-bank validation.
- PR #121 exact-head CI also passed: [run #52675237175](https://github.com/somanig/adaptive-learning-platform/actions/runs/52675237175).

### Updated content release decision

The P6 content pipeline is technically reproducible. The legacy audit reports zero duplicate IDs across its 6,400 inspected questions; the duplicate-prompt diagnostic and draft-bank validation both passed in main CI. However, only eight of 23 topics generated runtime records, there is no separate canonical copy for the eight legacy-named source folders, and the live D1 has zero released topics. The P6 content release gate remains **OPEN / NO-GO** for student delivery.


### Deployment automation gap confirmed

- The repository currently contains Cloudflare configuration-validation and live read-only inspection workflows, but **no GitHub Actions workflow that deploys the Worker to Cloudflare**.
- The local `cf:deploy` script performs a configuration check, builds the app and invokes Wrangler using the ignored `wrangler.local.jsonc`. This is not a governed, auditable production release pipeline.
- The tracked `wrangler.jsonc` intentionally contains a zero UUID placeholder for the D1 binding; deployment depends on generating the ignored local config from protected GitHub variables/secrets.
- Rate-limit namespace IDs are fixed in the tracked config. The current read-only workflow does not enumerate account-wide Worker bindings, so uniqueness is not yet proven.
- **Release gate:** before production deployment, add a protected GitHub Environment and manual, approval-gated deployment workflow; verify all three rate-limit namespace IDs are unique account-wide; require a verified database backup/recovery drill and schema compatibility; and record the deployed Worker version against the exact main commit. No automatic push-to-production trigger should be added.
