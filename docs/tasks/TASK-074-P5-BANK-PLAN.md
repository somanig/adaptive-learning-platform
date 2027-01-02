# TASK-074 - P5 question bank MVP

Roadmap task 26. Build: author P5 questions where needed, then review and release enough P5 topics for a P5 student to practise. Done when: enough P5 topics are live. Needs: TASK-073, merged as `cee0672`.

## What this branch delivers

P5 had no question-bank drafts at all. `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md` and `docs/PRIVATE_BETA_RELEASE_READINESS.md` both record that gap, with 33 official P5 micro topics and a per-topic target of 800 drafts.

This branch adds the authoring pipeline for P5 and runs it on fourteen of the sixteen P5 Standard topics.

| Topic | Strand | Drafts |
| --- | --- | --- |
| `sg-math-p5-10m` | Number and Algebra | 800 |
| `sg-math-p5-ops-order` | Number and Algebra | 800 |
| `sg-math-p5-fraction-multiply` | Number and Algebra | 800 |
| `sg-math-p5-decimal-shift` | Number and Algebra | 800 |
| `sg-math-p5-decimal-units` | Number and Algebra | 800 |
| `sg-math-p5-percentage` | Number and Algebra | 800 |
| `sg-math-p5-percent-quantity` | Number and Algebra | 800 |
| `sg-math-p5-rate` | Number and Algebra | 800 |
| `sg-math-p5-triangle-area` | Measurement and Geometry | 800 |
| `sg-math-p5-volume` | Measurement and Geometry | 800 |
| `sg-math-p5-volume-formula` | Measurement and Geometry | 800 |
| `sg-math-p5-angle-relations` | Measurement and Geometry | 800 |
| `sg-math-p5-triangle-properties` | Measurement and Geometry | 800 |
| `sg-math-p5-quad-properties` | Measurement and Geometry | 800 |

Eleven thousand two hundred drafts, covering every P5 Standard strand and topic except the two fraction topics below.

Each topic ships ten level files of 80 drafts: twenty per purpose (guided practice, independent check, transfer, retention recall) at each of ten internal difficulty levels. That is the volume `scripts/validate-question-bank-drafts.ts` requires for a non-P6 grade, so every batch passes or fails on the same rule as P6.

`scripts/draft-p5-topics.ts` holds one authoring record per topic: five prompt families per purpose plus the four-layer hint set. `npm run question-bank:draft-p5` dry-runs every registered topic; `npm run question-bank:draft-p5 -- --write <topic-id>` writes the level files and refuses to overwrite an existing topic directory.

`tests/p5QuestionDrafts.test.ts` checks the drafts independently of the generator: a table of twenty prompt families per topic recomputes every stored answer, so a wrong answer, a shifted family or a drifted file fails the build.

## What is still open

Nineteen official P5 topics remain: two Standard and seventeen Foundation, plus one textbook-supported extension.

The two Standard topics left are blocked on one decision, not on effort:

- `sg-math-p5-fraction-division` - division written as a fraction, fraction-decimal conversion
- `sg-math-p5-fraction-addsub-mixed` - addition and subtraction with mixed numbers

Both produce answers that are fractions, so they need a decision on learner answer format: a fraction input with an equivalence check, or a rewritten question whose answer is a whole number or decimal. Every topic on this branch avoids that question by construction, which is why the bank has no fraction answers yet.

After that, Foundation keeps its own bank of seventeen `sg-math-p5f-*` topics with simpler language, authored once the Standard pathway is complete, because the repository rule keeps the two pathways separate.

The extension topic `sg-math-p5s-fraction-remainder-unitary` needs an owner decision first, because it is not MOE-official scope.

## Definition of "enough", which only the owner can settle

The task's done-when line does not name a number. Three readings are defensible:

- Narrow: one released topic per strand, so a P5 student can practise number, measurement and geometry. This tranche plus one Foundation topic would meet it.
- Pathway: all sixteen P5 Standard topics released, mirroring the P6 Standard release of eight topics with the remaining fifteen in plan.
- Full: all thirty-three official P5 topics released at 800 drafts each, which is 26,400 questions and many review cycles.

The Jira issue asks the owner to choose. Nothing in this branch presumes the answer: the drafts are unpublished and require curriculum, mathematics and hint-leak review.

## Releasing a topic once it is reviewed

The release path is unchanged by this branch and is the same one `docs/tasks/TASK-073-P6-RELEASE-PLAN.md` describes: reviewer sign-off per topic, one administrator release per topic, and live state read back from `GET /api/release-gates`. Draft JSON is never student-deliverable, and no draft in this branch is referenced by runtime code.

## Privacy note

Drafts carry no learner data: no names, roles, emails, answers or progress. Prompts use ordinary classroom contexts (boxes, trays, chairs, books) and a test enforces that learner-facing text stays free of personal detail.
