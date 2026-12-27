# Stage 5–6: Adaptive Delivery and Question-Bank Operations

## Stage 5 — Student-safe adaptive delivery

- Anonymous students can retrieve only published, active, non-quarantined question DTOs.
- The public question list and single-question lookup no longer require Google sign-in.
- Requests for unpublished content remain denied unless the caller is a verified reviewer or administrator.
- Student answer evaluation remains server-side. Public responses do not expose canonical answers, evaluator internals, correctness flags, or confidential hints.
- The existing adaptive recommendation pipeline continues to select objectives from grade, pathway, Student Learning Profile evidence, prerequisite state, retention needs, recent exposure and available published question coverage.
- The question repository's remote cohort cache can now load for an unauthenticated student; it retains the static safe fallback if the remote service is unavailable.

## Stage 6 — Reviewer and administrator operations

- Bulk replenishment coverage now counts active published questions as well as reviewable drafts and already-reserved generation tasks. This prevents generating duplicates when an objective/purpose already has enough published content.
- Reviewer workspace shows the coverage snapshot returned by the generation planner, including published and draft counts against each target.
- Review decisions support approve, request changes and explicit reject, each requiring a substantive rationale.
- Rejected drafts are terminal and remain unpublished. Approval also remains separate from publication; no draft is automatically exposed to students.
- Existing role checks, verified-email requirements, author/approver separation, deterministic quality gates, daily request budgets and bounded worker processing remain in force.

## Sign-in feedback

- The sign-in button now visibly enters a connecting state.
- If Firebase's redirect call fails, the UI shows the mapped Firebase error. If the call resolves but the browser remains on the app, the UI shows the Firebase provider/authorized-domain checks instead of silently appearing unresponsive.
- The repository cannot enable Google sign-in or authorize localhost in the Firebase Console. Those settings must be confirmed in the Firebase project.

## Operational boundary

Firestore-backed generation, reviewer queues, persisted decisions and cloud learner sync still require Firebase Admin credentials and Firestore IAM access. This code change does not create credentials, modify Firebase Console settings, deploy infrastructure, or publish questions.
