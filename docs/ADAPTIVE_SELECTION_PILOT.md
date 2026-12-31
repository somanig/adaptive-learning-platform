# P6 pilot adaptive question selection

**Status:** Implemented in source; exact-head CI and review pending.  
**Scope:** Restricted P6 pilot question endpoint only. This is not the complete MEDHORA adaptive-learning model.

## Current rule

The student endpoint selects from questions that are current, valid, non-example and released for the requested topic. It does not return internal difficulty or answer-side data.

The next internal difficulty is calibrated from the latest five scored attempts for that learner and topic:

- Only `correct` and `incorrect` outcomes count as scored evidence.
- Evidence is grouped by pedagogical purpose; guided-practice outcomes are not pooled with independent-check, transfer or retention outcomes.
- `skipped` attempts are ignored for difficulty calibration.
- Fewer than three scored attempts keep the learner at the latest observed difficulty (or level 1 before scored evidence exists).
- At least 80% correct moves the target up by one internal level.
- At most 40% correct moves the target down by one internal level.
- Intermediate evidence keeps the current level.
- The target is clamped to the internal range 1–10.
- The endpoint first preserves the existing ordinal order of pedagogical purposes by finding the next purpose with an unattempted eligible question. It then chooses the unattempted question closest to the target difficulty within that purpose. Ties are resolved by question ordinal.
- The API response contains only the existing public question projection and cursor. Internal difficulty is not sent to the browser.
- The server refuses to advance past the current question until that learner has submitted an answer or skip for it.

The small step size and minimum evidence count are intentional safeguards against treating one or two answers as a stable learner trait. A skip is not treated as a wrong answer. These percentage thresholds are a provisional question-selection heuristic only, not a mastery criterion or SLP state transition. They have not yet been validated with educator or pilot evidence and must be calibrated before any broader release.

## Boundaries and next work

This slice is an adaptive *question difficulty* rule, not a full Student Learning Profile or recommendation engine. It does not yet:

- select the next learning objective from prerequisite and curriculum evidence;
- distinguish guided practice, independent verification, transfer and retention as separate evidence states;
- model misconceptions, confidence, evidence recency or contradictory evidence;
- schedule deliberate retention revisits;
- provide parent-facing explanations or a recommendation rationale record.

Those capabilities remain open. Do not describe this pilot rule as mastery, an intelligence score, or a permanent ability label. The internal 1–10 scale remains backend-only; student-facing labels remain Basic, Medium and Expert.

## Verification

Deterministic unit tests cover minimum evidence, correct/incorrect thresholds, mixed evidence, skipped attempts and the 1–10 bounds. The Cloud CI risky tier must pass on the exact PR head before merge. No live data, migrations, production deployment or content release is part of this change.
