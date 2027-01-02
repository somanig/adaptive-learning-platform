# TASK-074 - P5 question bank MVP

Roadmap task 26. Build: author P5 questions where needed, then review and release enough P5 topics for a P5 student to practise. Done when: enough P5 topics are live. Needs: TASK-073, merged as `cee0672`.

## What this branch delivers

P5 had no question-bank drafts at all. `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md` and `docs/PRIVATE_BETA_RELEASE_READINESS.md` both record that gap, with 33 official P5 micro topics and a per-topic target of 800 drafts.

This branch adds the authoring pipeline for P5 and runs it on the first three P5 Standard topics.

| Topic | Pathway | MOE topic | Drafts |
| --- | --- | --- | --- |
| `sg-math-p5-ops-order` | Standard | P5 Standard Whole Numbers 2.1-2.3 | 800 |
| `sg-math-p5-percentage` | Standard | P5 Standard Percentage 1.1-1.2 | 800 |
| `sg-math-p5-triangle-area` | Standard | P5 Standard Area of Triangle 1.1-1.3 | 800 |

Each topic ships ten level files of 80 drafts: twenty per purpose (guided practice, independent check, transfer, retention recall) at each of ten internal difficulty levels. That is the volume `scripts/validate-question-bank-drafts.ts` requires for a non-P6 grade, so every batch passes or fails on the same rule as P6.

`scripts/draft-p5-topics.ts` holds one authoring record per topic: five prompt families per purpose plus the four-layer hint set. `npm run question-bank:draft-p5` dry-runs every registered topic; `npm run question-bank:draft-p5 -- --write <topic-id>` writes the level files and refuses to overwrite an existing topic directory.

`tests/p5QuestionDrafts.test.ts` checks the drafts independently of the generator: a table of twenty prompt families per topic recomputes every stored answer, so a wrong answer, a shifted family or a drifted file fails the build.

## What is still open

Thirty-one P5 topics remain: thirteen Standard, seventeen Foundation, and one textbook-supported extension.

Standard, in authoring order after this tranche:

1. `sg-math-p5-10m` - multiplying and dividing by tens, hundreds and thousands
2. `sg-math-p5-fraction-division` - division written as a fraction, fraction-decimal conversion
3. `sg-math-p5-fraction-addsub-mixed` - addition and subtraction with mixed numbers
4. `sg-math-p5-fraction-multiply` - multiplying proper and improper fractions
5. `sg-math-p5-decimal-shift` - decimals multiplied and divided by powers of ten
6. `sg-math-p5-decimal-units` - decimal metric conversions
7. `sg-math-p5-percent-quantity` - percentage of a quantity, reverse percentage
8. `sg-math-p5-rate` - rate, total amount and number of units
9. `sg-math-p5-volume` - unit cubes and cubic units
10. `sg-math-p5-volume-formula` - volume of cube and cuboid by formula
11. `sg-math-p5-angle-relations` - angles on lines and at a point
12. `sg-math-p5-triangle-properties` - angle sum and properties of triangles
13. `sg-math-p5-quad-properties` - properties of quadrilaterals

Foundation keeps its own bank, as the repository rule requires: seventeen `sg-math-p5f-*` topics, authored after the Standard set.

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
