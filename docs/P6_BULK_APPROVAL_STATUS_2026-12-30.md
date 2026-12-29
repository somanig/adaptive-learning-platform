# P6 bulk approval process — status and handover

**Checkpoint:** 30 December 2026 (SGT)  
**Repository:** somanig/adaptive-learning-platform  
**Main commit inspected:** 5e69b37b4ecab254d3fc32e29c8979f0648bdf6d  
**Main CI:** [Cloud CI #1363 — passed](https://github.com/somanig/adaptive-learning-platform/actions/runs/52564145492)

## Executive status

The work was not simply interrupted before the review system existed. Several relevant parts were subsequently merged. However, the **bulk question-approval operation itself is not implemented or evidenced**.

The current design has per-question review decisions and admin topic release. It does not have a verified “approve selected”, “approve all”, or batch topic publication control. No human review campaign is recorded as completed, and the Cloudflare pilot's seed starts with zero released topics.

## Relevant merged work

| PR | What it added | What it does not prove |
|---|---|---|
| [#95](https://github.com/somanig/adaptive-learning-platform/pull/95) | Digest-bound independent review gate for curriculum, mathematics and hint safety; two distinct reviewers required. | No approval records were created by merging the PR. |
| [#96](https://github.com/somanig/adaptive-learning-platform/pull/96) | Production readiness now requires complete approved P6 content. | Current preview remains not ready. |
| [#97](https://github.com/somanig/adaptive-learning-platform/pull/97) | 2,400 provisional questions for the 15 missing P6 topics. | Drafts are not approved or released. |
| [#98](https://github.com/somanig/adaptive-learning-platform/pull/98) | Collaborative review UI/service; per-question review in three areas; admin publish/withdraw by topic; audit and digest gates. | No bulk approve operation; no human approvals or production release were created. |
| [#99](https://github.com/somanig/adaptive-learning-platform/pull/99) | Separate Cloudflare Workers/D1 P6 pilot deployed with 8,800 seeded questions. | Deployment summary says zero topics released. |
| [#100](https://github.com/somanig/adaptive-learning-platform/pull/100) | Account creation, verification, password reset and admin approval/denial of student/reviewer access requests. | Account approval is not question approval. |
| [#101](https://github.com/somanig/adaptive-learning-platform/pull/101) | Email verification fallback. | No effect on content-review status. |
| [#102](https://github.com/somanig/adaptive-learning-platform/pull/102) | Google sign-in for the pilot; live popup reached Google's account selector. | Sign-in availability does not release content. |

## Existing review rules

The Firebase/Firestore workflow in docs/P6_COLLABORATIVE_REVIEW.md requires, for every question:
- curriculum-alignment approval;
- mathematical-correctness approval;
- hint-safety approval;
- at least two distinct reviewer accounts in each review area.

Reviewers can update their own decisions, but cannot overwrite another reviewer's decision. Decisions are audited. An administrator can release a topic only after every question has the required approvals and passes automated validation. Any new review decision withdraws that topic, and source changes invalidate digest-bound approvals.

The Cloudflare pilot documentation, docs/CLOUDFLARE_P6_PILOT.md, describes the corresponding three-area/two-reviewer rule and says the initial seed does not release any topic.

## Estimated workload

The Cloudflare pilot has 8,800 seeded questions. If all are in scope and each of the three review areas requires two independent approvals, the upper-bound workload is **52,800 reviewer-area approval records**. This is only a workload estimate. It is not evidence that every record is ready, valid, or reviewed.

## What remains to be done

1. **Choose one release target.** Decide whether the P6 pilot's operational source of truth is Cloudflare Workers/D1 or Firebase/Firestore. Keep their accounts, question banks and approval records separate.
2. **Implement batch review tooling.** Provide topic/level filters, reviewer assignment, multi-select navigation, progress and resumable queues. Store each decision against its question ID and source digest.
3. **Preserve independent human decisions.** Batch UX may make work faster, but it must not auto-create approvals, reuse one reviewer's decision as another's, or bypass the three review areas.
4. **Implement admin batch topic release only after review completion.** Each topic release must be independently validated, digest-bound and audited. Partial failures must not release unqualified topics.
5. **Add concurrency and recovery tests.** Cover stale content digests, simultaneous reviewers, partial failures, retries, duplicate actions, reviewer identity, audit immutability and withdrawal after edits.
6. **Run a synthetic end-to-end proof.** Complete reviews on one synthetic topic using distinct reviewer accounts, release it as admin, verify student delivery, then withdraw it and verify access stops.
7. **Record deployment evidence.** Capture the actual environment, deployed commit, schema/migration and seed version, topic-by-topic release status, reviewer decision evidence and CI run.

## Release decision

- Bulk question approval: **not implemented / not evidenced**.
- Per-question collaborative review: **implemented in the Firebase/Firestore application**.
- Cloudflare pilot: **deployed according to PR #99; zero topics released at the recorded deployment checkpoint**.
- Admin account-request approval: **implemented**, but separate from question approval.
- Production content release: **NO-GO** until review evidence and topic releases are completed and verified.

Do not use bulk operations to bypass independent review. No child learner data should be used for this unfinished approval exercise.

## Architecture decision — 30 December 2026

**Decision: Cloudflare Workers / D1 is the canonical backend for the live platform and all forward P6 production work.** This is an explicit product-owner decision, not a proposal to launch a separate pilot.

- Treat the currently live Cloudflare Workers/D1 application as the production baseline.
- Keep question content, users, reviewer identities, approval records, release state and audit history in the Cloudflare/D1 path.
- Do not extend Firebase/Firestore as a parallel production path, and do not migrate live users or content to Firebase.
- Port or reimplement any useful Firebase/Firestore review behaviour in the Cloudflare/D1 application only where the live implementation lacks it. Preserve existing live data and verify schema compatibility before any migration.
- PR #99's zero-released-topic figure describes its recorded seed/deployment checkpoint only. It is not a statement about the current live platform. Current live topic-release state must be read from the live D1 database and deployment, not inferred from that historical PR summary.
- The remaining task is to inspect the live Cloudflare implementation and current D1 release records, then complete and verify the review/release workflow there.

This decision supersedes the earlier open-ended instruction to choose between Cloudflare/D1 and Firebase/Firestore.
