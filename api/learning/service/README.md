# api/learning/service

Wiring that connects practice attempts to the learning engine. It uses only the ports of `api/learning/`, `api/practice/` and `api/content/`. It does not change engine rules, practice rules or content rules.

## Files

- `attemptHandling.ts`: `submitAttempt(deps, input)` records a practice attempt through `api/practice/`, builds `AttemptEvidence`, calls `LearningEngine.processAttempt` once, then returns updated mastery, the next item and a revisit prompt.
- `checkHandling.ts`: `getCheckSessionQuestion` and `requireCheckSessionQuestion` wrap the content module's released-only check lookup. Draft and generated items are refused in check sessions.
- `misconceptionRecheck.ts`: the narrow `QuestionBankFacts` port plus the rules for clearing a learner's own hypotheses. Only a correct, unassisted independent, transfer or retention task can clear one, and only when the item's confidential map confirms the same code.
- `nextItem.ts`: `createLearningEngine`, `selectNextItem` and `nextItemFromRecommendation` select the next item through the learning engine recommendation pipeline.
- `revisit.ts`: `nextReviewDate`, `revisitPromptFor` and `pickDueRevisit` read the spaced revisit date only from `next_review_at` and pick the due revisit that leads the next activity.
- `sessionMode.ts`: maps a delivered item's purpose to the learning mode and falls back to the session kind when no purpose is known.
- `index.ts`: public exports.

## Ports used

- `api/learning/ports.ts`: `AttemptsReader`, `MasteryStore`, `QuestionChooser`, `MasteryRecord`, `AttemptEvidence`.
- `api/practice/ports.ts`: `PracticeStore`, `AnswerChecker`, `PracticeAttempt`, `CheckableQuestion`.
- `api/content/ports.ts`: `ContentStore` (through `getCheckSessionItem`).
- `QuestionBankFacts` (in `misconceptionRecheck.ts`): the part of the content question-bank repository the wire needs. `QuestionBankRepository` satisfies it.

Tests use in-memory stores (`MemoryPracticeStore`, `MemoryContentStore`, `MemoryAttemptsReader`, `MemoryMasteryStore`, `MemoryQuestionChooser`) and the real `QuestionBankRepository` over the in-memory content store.

## Rules

- Every practice attempt goes to the learning engine and updates mastery once.
- The delivered item's purpose sets the learning mode when the caller does not name one: guided practice is guided, independent check is independent, transfer is transfer, retention check is retention.
- Generated practice items move a learner towards mastery but never confirm it.
- A check session uses released bank items only. Only an approved and released bank item in a check session can confirm mastery.
- A misconception hypothesis is read from the learner's own mastery record. A correct guided or supported answer never clears it. A correct unassisted independent, transfer or retention answer clears only the codes that the item's confidential map confirms. An unrelated correct answer leaves it open.
- An open hypothesis makes the next activity a remediation for that objective. Once it clears, the next activity follows the ordinary rules, such as a transfer check after independent evidence.
- `next_review_at` drives revisit prompts and the spaced revisit. A confirmed objective leads the next activity only when its review date is due; a successful retention check extends the interval. No streak penalty, ranking or ability label is added.

## Running tests

From the repository root:

```sh
npm run test:learning-wire
```

The root `test:unit` script runs this suite after `test:learning`.
