# Phase 4 — Bulk Generation and Replenishment

Status: implementation complete on feature branch `phase-3a/question-blueprint`. Main is unchanged.

## Delivered

### 4A — Coverage planning
- Plans replenishment from validated, curriculum-mapped objectives only.
- Tracks existing reviewable drafts by objective and learning purpose.
- Avoids planning duplicate work already reserved in queued or processing jobs.
- Supports guided practice, independent checks, transfer, and retention checks.
- Limits each job to 10 items, each UTC day to 25 reserved provider requests, and each objective/purpose pair to 2 drafts.

### 4B — Bounded job execution
- Reviewer-only endpoints create, list, and process generation jobs.
- Each processing request handles at most 2 tasks sequentially.
- Task leases expire after 2 minutes; expired leases may be reclaimed.
- Task results use deterministic draft IDs to make persistence idempotent.
- Each generated item passes the Phase 3 deterministic quality gate.
- Quality-passed drafts enter `pending_review`; failed drafts remain `quality_failed`.
- Generation failures are recorded per task and do not silently publish or approve content.

### 4C — Cost and usage controls
- A planned item reserves one provider request before processing begins.
- Daily allowance is reserved transactionally to prevent concurrent overbooking.
- Failed generation attempts still consume the reserved allowance (conservative accounting).
- Limits are request-count controls, not a currency estimate; provider token/cost telemetry is not currently available from the adapter.
- The reviewer API exposes daily UTC usage and remaining allowance.

### 4D — Reviewer integration
- Reviewer workspace can plan a batch, refresh job status, and run bounded processing chunks.
- One click runs up to five chunks (at most 10 items), each chunk still independently capped at 2 items.
- Job progress and terminal states are displayed.
- Quality-passed drafts flow into the existing independent reviewer queue.
- Approval remains separate from publication; no job can publish student-facing content.

## API

- `POST /api/question-bank/generation-jobs/plan`
- `GET /api/question-bank/generation-jobs`
- `POST /api/question-bank/generation-jobs/:jobId/process`
- Existing `GET /api/question-bank/drafts?status=pending_review`
- Existing `POST /api/question-bank/drafts/:draftId/review`

All endpoints require a verified reviewer or admin identity. Firestore must be configured.

## Operational boundary

This is a persisted, authenticated, bounded worker endpoint—not yet an autonomous background service. A scheduled Cloud Tasks / Cloud Run worker, deployment configuration, IAM permissions, Firebase Admin credentials, and production monitoring remain infrastructure setup tasks. The reviewer UI can invoke processing while authenticated. No Firebase credentials or live database changes were made by this implementation.

## Safety and publication
- Generated items are original draft candidates and require human review.
- Quality failures are blocked from approval.
- No automatic publication or student delivery is introduced.
- Existing curriculum, adaptive delivery, and main branch are not changed.


## Expanded question coverage (2026-12)

- Generation planning now tracks coverage separately for each validated learning objective, each of seven learning purposes (broad and targeted diagnostics, teaching, guided practice, independent checks, transfer and retention), and each overall question difficulty level from 1 to 10.
- The nine existing WS02 difficulty attributes remain on their approved 1–4 scales; the new 1–10 score is a separate overall question-difficulty target within the same grade, pathway and objective.
- The planner fills broad curriculum coverage before deeper replenishment, rather than exhausting the first objective first.
- Bounded capacity is 50 items per job and 100 reserved provider requests per UTC day. Each processing request handles at most five items; the reviewer UI can process up to 50 items per click.
- Generated content remains unpublished and requires deterministic quality checks and human review. These limits are operational safeguards, not a guarantee that the full bank is already generated.
