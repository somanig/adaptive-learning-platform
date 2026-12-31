# api/learning/service

Wiring that connects practice attempts to the learning engine. It uses only the ports of `api/learning/`, `api/practice/` and `api/content/`. It does not change engine rules, practice rules or content rules.

## Files

- `attemptHandling.ts`: `submitAttempt(deps, input)` records a practice attempt through `api/practice/`, builds `AttemptEvidence`, calls `LearningEngine.processAttempt` once, then returns updated mastery, the next item and a revisit prompt.
- `checkHandling.ts`: `getCheckSessionQuestion` and `requireCheckSessionQuestion` wrap the content module's released-only check lookup. Draft and generated items are refused in check sessions.
- `nextItem.ts`: `createLearningEngine`, `selectNextItem` and `nextItemFromRecommendation` select the next item through the learning engine recommendation pipeline.
- `revisit.ts`: `nextReviewDate` and `revisitPromptFor` read the spaced revisit date only from `next_review_at`.
- `index.ts`: public exports.

## Ports used

- `api/learning/ports.ts`: `AttemptsReader`, `MasteryStore`, `QuestionChooser`, `MasteryRecord`, `AttemptEvidence`.
- `api/practice/ports.ts`: `PracticeStore`, `AnswerChecker`, `PracticeAttempt`, `CheckableQuestion`.
- `api/content/ports.ts`: `ContentStore` (through `getCheckSessionItem`).

Tests use in-memory stores (`MemoryPracticeStore`, `MemoryContentStore`, `MemoryAttemptsReader`, `MemoryMasteryStore`, `MemoryQuestionChooser`).

## Rules

- Every practice attempt goes to the learning engine and updates mastery once.
- Generated practice items move a learner towards mastery but never confirm it.
- A check session uses released bank items only. Only an approved and released bank item in a check session can confirm mastery.
- `next_review_at` drives revisit prompts. No streak penalty, ranking or ability label is added.

## Running tests

From the repository root:

```sh
npm run test:learning-wire
```

The root `test:unit` script runs this suite after `test:learning`.
