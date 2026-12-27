# Phase 5 — Reviewer and Administrator Question-Bank Workspace

Status: implementation branch in progress.

## Objective
Provide a single protected operational workspace for authorised reviewers and administrators to inspect the central question bank, review generated candidates, understand quality and validation findings, and audit review decisions.

## Delivered in this phase
- Dedicated Question Bank Control Centre view within the existing Reviewer Workspace.
- Inventory filters for cohort, learning purpose, publication status and curriculum approval lifecycle.
- Bounded paginated retrieval of public question metadata, including unpublished records for verified reviewers.
- Client-side search over the currently loaded page.
- Protected confidential inspector for canonical answers, answer options, evaluator configuration, L0–L3 hints, worked solution and key takeaway.
- Validation report display, including errors, warnings, quarantine state and check timestamp.
- Immutable question version history display.
- Draft review queue with status filtering across pending review, quality failed, changes requested, approved and rejected.
- Per-draft rationale fields to prevent one draft's review notes being accidentally reused for another.
- Review history display from immutable review-event records.
- Approve, request-changes and reject actions remain subject to server-side quality gate, verified reviewer role, author/approver separation and mandatory rationale.

## Security boundaries
- Every inventory and confidential detail request is authenticated and restricted to verified reviewer/admin roles.
- Student question delivery remains limited to published, active and non-quarantined records.
- Confidential answer/evaluator data is never added to student-facing DTOs.
- This phase does not add a publish/unpublish button. Review approval and student publication remain separate operations.
- No real learner data, production credentials or Firestore data migrations are included.

## Operational dependency
Firestore-backed inventory, confidential details, version history, review queue and review events require Firebase Admin credentials and Firestore IAM access. The interface reports backend errors when this is not configured; it does not silently substitute fabricated records.
