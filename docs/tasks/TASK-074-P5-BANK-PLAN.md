# TASK-074 - P5 question bank MVP

Roadmap task 26. Build: author P5 questions where needed, then review and release enough P5 topics for a P5 student to practise. Done when: enough P5 topics are live. Needs: TASK-073, merged as `cee0672`.

## What this branch delivers

P5 had no question-bank drafts at all. `docs/QUESTION_BANK_COVERAGE_AND_EXPANSION_PLAN.md` and `docs/PRIVATE_BETA_RELEASE_READINESS.md` both record that gap, with 33 official P5 micro topics and a per-topic target of 800 drafts.

This branch adds the authoring pipeline for P5 and runs it on all sixteen P5 Standard topics.

| Topic | Strand | Drafts |
| --- | --- | --- |
| `sg-math-p5-10m` | Number and Algebra | 800 |
| `sg-math-p5-ops-order` | Number and Algebra | 800 |
| `sg-math-p5-fraction-division` | Number and Algebra | 800 |
| `sg-math-p5-fraction-addsub-mixed` | Number and Algebra | 800 |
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

Twelve thousand eight hundred drafts: every P5 Standard topic in the official catalogue.

Foundation has started:

| Topic | Strand | Drafts |
| --- | --- | --- |
| `sg-math-p5f-place` | Number and Algebra | 800 |
| `sg-math-p5f-factors` | Number and Algebra | 800 |
| `sg-math-p5f-time` | Measurement and Geometry | 800 |

Each topic ships ten level files of 80 drafts: twenty per purpose (guided practice, independent check, transfer, retention recall) at each of ten internal difficulty levels. That is the volume `scripts/validate-question-bank-drafts.ts` requires for a non-P6 grade, so every batch passes or fails on the same rule as P6.

`scripts/draft-p5-topics.ts` holds one authoring record per topic: five prompt families per purpose plus the four-layer hint set. `npm run question-bank:draft-p5` dry-runs every registered topic; `npm run question-bank:draft-p5 -- --write <topic-id>` writes the level files and refuses to overwrite an existing topic directory.

`tests/p5QuestionDrafts.test.ts` checks the drafts independently of the generator: a table of twenty prompt families per topic recomputes every stored answer, so a wrong answer, a shifted family or a drifted file fails the build.

## What is still open

Fourteen Foundation topics remain, plus one textbook-supported extension.

Foundation keeps its own bank of `sg-math-p5f-*` topics with simpler language, authored after the Standard pathway, because the repository rule keeps the two pathways separate. Every parent topic now has a Standard bank to model them on.

The extension topic `sg-math-p5s-fraction-remainder-unitary` still needs an owner decision, because it is not MOE-official scope.

## Fraction answers

The two fraction topics originally looked blocked on a learner answer format. They were not: `format: "fraction_input"` with a `deterministic_fraction` evaluator is already part of the draft schema and is already used by the P6 fraction topics. What the decision would have changed is presentation, not capability.

These drafts follow the existing convention. The canonical answer is an improper fraction in lowest terms, such as `25/4`, and the evaluator carries `allowEquivalentForms: true` and `requireSimplified: true`, so a learner typing `6 1/4` or `50/8` is graded against the same value. Prompts state the requirement in words: "Give the answer as a fraction in its simplest form."

The generator now refuses to write a fraction answer that is not reduced, so a mis-simplified key cannot reach the bank.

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
