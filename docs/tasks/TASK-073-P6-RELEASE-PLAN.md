# TASK-073 - Review and release the remaining P6 topics

Status: plan complete on branch `agent/openhands/task-073-review-release-p6`, pull request open, not
merged, not deployed. No topic was reviewed or released by this work, and none can be: only a signed-in
reviewer or administrator in the deployed app creates a sign-off or a release. No migration.

Last updated: 2 January 2027. Built from `main` at `e8cd59e` (TASK-068 merged). All counts below come
from the repository and are reproducible with `npm run question-bank:release-readiness`. Roles are
named by title only.

## What the task asked for

- Run the review and release process topic by topic, with the lighter rule: one reviewer check per
  question plus student reports.
- Done when all 23 P6 topics are released, or a written plan covers the rest.

This document is the second option. It covers all 23 topics, states the rule in force, gives the
per-topic order and procedure, and defines the evidence that closes the task. The work that remains is
reviewer and administrator work in the deployed app.

## The rule in force

The lighter rule replaced the older "two reviewers in each of three areas" rule. It now means:

1. One reviewer sign-off per question, for the current review pass and content hash.
2. Student reports feed reviewer attention. A reported question is checked again and, if the content
   changed, needs a fresh sign-off before release.
3. An administrator releases a topic only when the release gate passes, and can withdraw a topic with
   a reason. Any content change or new sign-off withdraws the topic automatically.

Where the rule lives:

| Part | File |
| --- | --- |
| Sign-off record, review pass and content hash | `medhora/worker/reviewRelease.ts` |
| Release gate and queue | `medhora/worker/reviewRelease.ts` |
| Sign-off and release routes | `medhora/worker/index.ts` |
| Student report capture | `api/worker/routes/report.ts`, `api/content/questionReports.ts` |
| Reported and sampled generated items for reviewers | `medhora/worker/generatedReview.ts` |
| Tested rule | `medhora/tests/content-review-release.test.ts`, `tests/reviewRelease.test.ts` |

The release gate for one topic refuses release unless every question loads, passes its deterministic
checks, has a sign-off for the current review pass, that sign-off matches the current content hash, and
the decision is `approved`. The gate returns the exact reasons, so an administrator never has to guess
what is missing.

## What the repository can and cannot prove

The repository holds the draft content, the review code and the gate code. It does not hold the live
sign-off or release rows. Those live in Turso and must be read in the deployed app:

- `GET /api/release-gates` returns the gate for every topic, with counts and blocking reasons.
- `GET /api/release-gate/:topicId` returns one topic.

Any figure in an older document about released topics is historical. The 30 December 2026 inspection
recorded 23 topic rows, 0 released topics and 8,800 declared questions in the D1 pilot database. That
record is evidence about that date, not about the current Turso database.

## Current evidence for the 23 topics

`npm run question-bank:release-readiness` reads the topic catalog, the draft batches and the static
review manifest:

- 23 P6 official-syllabus topics, all with draft source: 230 batches, 8,800 draft questions.
- 8 topics have legacy batches of 80 questions per level (800 each). The runtime compiler keeps five
  per purpose from each block.
- 15 topics have direct batches of 16 questions per level (160 each). The volume policy keeps these
  as authored.
- Every batch is still `draft_requires_curriculum_and_math_review`.
- The static review manifest holds 0 approvals, 8 technical preview entries and 15 digest mismatches.
  The static manifest governs the static browser bundle, not the live Turso release, so a mismatch
  there is a bundle gate and not a live release decision.

## The 23 topics, in release order

Standard pathway first, because P6 Standard is the learner scope in the current pilot, then
Foundation. Inside each pathway the eight legacy-bank topics come first: they already pass structural
checks and sit in technical preview, so the reviewer reads a settled bank.

| # | Topic | Pathway | MOE topic | Draft questions | Batch shape | Static review |
|---|---|---|---|---|---|---|
| 1 | `sg-math-p6-fraction-divide` | Standard | `moe25_p6s_frac_1` | 800 | legacy 80/level | technical preview |
| 2 | `sg-math-p6-percentage-reverse` | Standard | `moe25_p6s_pct_1` | 800 | legacy 80/level | technical preview |
| 3 | `sg-math-p6-percentage-change` | Standard | `moe25_p6s_pct_1` | 800 | legacy 80/level | technical preview |
| 4 | `sg-math-p6-ratio-basics` | Standard | `moe25_p6s_ratio_1` | 800 | legacy 80/level | technical preview |
| 5 | `sg-math-p6-ratio-sharing` | Standard | `moe25_p6s_ratio_1` | 800 | legacy 80/level | technical preview |
| 6 | `sg-math-p6-ratio-relations` | Standard | `moe25_p6s_ratio_1` | 800 | legacy 80/level | technical preview |
| 7 | `sg-math-p6-algebra-unknown` | Standard | `moe25_p6s_alg_1` | 800 | legacy 80/level | technical preview |
| 8 | `sg-math-p6-algebra-simplify` | Standard | `moe25_p6s_alg_1` | 800 | legacy 80/level | technical preview |
| 9 | `sg-math-p6-algebra-equations` | Standard | `moe25_p6s_alg_1` | 160 | direct 16/level | blocked |
| 10 | `sg-math-p6-circle` | Standard | `moe25_p6s_av_1` | 160 | direct 16/level | blocked |
| 11 | `sg-math-p6-composite-circle` | Standard | `moe25_p6s_av_1` | 160 | direct 16/level | blocked |
| 12 | `sg-math-p6-volume-unknown` | Standard | `moe25_p6s_av_2` | 160 | direct 16/level | blocked |
| 13 | `sg-math-p6-composite-angles` | Standard | `moe25_p6s_geo_1` | 160 | direct 16/level | blocked |
| 14 | `sg-math-p6-average` | Standard | `moe25_p6s_stat_1` | 160 | direct 16/level | blocked |
| 15 | `sg-math-p6f-frac-div` | Foundation | `moe25_p6f_frac_1` | 160 | direct 16/level | blocked |
| 16 | `sg-math-p6f-frac-divide` | Foundation | `moe25_p6f_frac_2` | 160 | direct 16/level | blocked |
| 17 | `sg-math-p6f-decimal` | Foundation | `moe25_p6f_dec_1` | 160 | direct 16/level | blocked |
| 18 | `sg-math-p6f-percent` | Foundation | `moe25_p6f_pct_1` | 160 | direct 16/level | blocked |
| 19 | `sg-math-p6f-triangle-area` | Foundation | `moe25_p6f_av_1` | 160 | direct 16/level | blocked |
| 20 | `sg-math-p6f-volume` | Foundation | `moe25_p6f_av_2` | 160 | direct 16/level | blocked |
| 21 | `sg-math-p6f-triangle-geometry` | Foundation | `moe25_p6f_geo_1` | 160 | direct 16/level | blocked |
| 22 | `sg-math-p6f-pie` | Foundation | `moe25_p6f_stat_1` | 160 | direct 16/level | blocked |
| 23 | `sg-math-p6f-average` | Foundation | `moe25_p6f_stat_2` | 160 | direct 16/level | blocked |

"Blocked" here means only that the static bundle manifest has no entry for the current draft digest.
It says nothing about the live sign-off state.

## Procedure for one topic

Reviewer, in the deployed app:

1. `GET /api/release-gates` and note the topic's `questionCount`, `approvedCount` and reasons. This is
   the starting figure that the release decision will be measured against.
2. `GET /api/signoff-queue/:topicId` and work the queue. Questions with the most content flags
   (duplicate, answer mismatch, hint leak) come first. Each row carries the text, the answer, the
   checks, the content hash and the current sign-off.
3. `GET /api/review-reports` lists the generated items students marked for review. Read that list
   before releasing a topic. A reported question is read again even when it sits far down the queue.
4. Approve or reject each question with a short comment. `POST /api/signoff/:topicId/:questionId` takes
   `decision`, `comment` and an optional `expectedContentHash`; a stale hash is refused with `409`.
   `POST /api/signoff-batch/:topicId` approves every question that passes all checks and is not already
   approved for the current content, and reports how many it skipped. The batch endpoint saves clicks.
   It does not decide content: a question the reviewer has not read is still the reviewer's risk.
5. A question that needs a content fix is rejected with a reason. Content is fixed in the draft source
   and re-imported through the normal ordered migration and import process, never by ad-hoc SQL. The
   next import gives that question a new review pass and content hash, so it needs a fresh sign-off.

Administrator, in the deployed app:

6. `GET /api/release-gate/:topicId` and confirm `canRelease` is true with no reasons.
7. `POST /api/release/:topicId` releases one topic. One topic per release is the default for this task:
   a batch refuses the whole set if one topic fails, and a refused batch is harder to read in the audit.
8. Record the evidence row below.

Student reports:

9. A child reports a question from practice with one of the fixed reasons. No free text and no learner
   identity reach the report row.
10. A new sign-off and a content change both withdraw the release: saving a sign-off clears the topic's
    release digest in the same write batch. So a question fixed after a report goes back through review
    and release before it is served again.

Withdrawal:

11. `POST /api/withdraw/:topicId` with a reason stops learner delivery of that topic immediately. Use it
    when a report or a spot check finds a content problem after release.

## Evidence that closes TASK-073

One row per released topic, recorded by the administrator who released it, with no learner data and no
personal names:

| Field | Source |
| --- | --- |
| Topic id and release time | `GET /api/release-gates`, release audit |
| Question count and approved count at release | `GET /api/release-gate/:topicId` |
| Content digest released | Gate response and release audit |
| Reviewer count per topic | Sign-off rows for the topic, counted, not named |
| Batch or single release id | Release audit |
| Student reports after release, and what was done | Reviewer reports list |

TASK-073 is complete when this table covers all 23 topics, either released with evidence or withdrawn
with a written reason and a follow-up owner. The readiness gate for real learner data stays NO-GO until
the owner gives a written GO, as it did before this task.

## Effort

8,800 questions need a reviewer decision. The batch endpoint removes the per-question click cost, not
the reading cost. The eight legacy-bank topics hold 6,400 of those questions and 15 topics hold 2,400.
Releasing the 15 direct-bank topics first at the same reading standard is the smaller job, and this plan
keeps the order Standard-then-Foundation only for learner scope, not for reviewer convenience. If the
owner wants speed, the order within a pathway can change; nothing in the code depends on it.

## What this pull request does not do

- It does not create a sign-off, a release, a withdrawal or a review event. Tests, seeds, scripts,
  migrations and documents must never contain one.
- It does not read or write the live Turso database and does not infer live release state.
- It does not change the release gate, the review rules, limits, secrets or deploy settings.
- It does not edit the board or the shared documents owned by the integrator.

## Re-running the evidence

```bash
npm run question-bank:release-readiness
```

The report fails fast if a P6 topic in the catalog has no draft source, or if a topic's draft volume
matches neither batch shape, so the plan cannot silently describe a topic that is no longer in the
queue. `tests/p6ReleasePlan.test.ts` keeps this page in step with the catalog and the drafts.
