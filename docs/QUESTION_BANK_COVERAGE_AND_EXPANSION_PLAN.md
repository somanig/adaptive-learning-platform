# Question Bank Coverage and Expansion Plan

**Date:** 28 December 2026  
**Status:** Requirement corrected and approved; content expansion in progress  
**Subject priority:** Singapore MOE Primary Mathematics, P1–P6  
**Student-facing difficulty labels:** Basic, Medium, Expert  
**Internal calibration:** 10 levels (1–10), hidden from students

## 1. Non-negotiable minimum

The product owner clarified that **each of the four required question purposes must independently contain at least 20 questions** at every internal difficulty level for every granular topic/microtopic:

| Required purpose | Minimum per microtopic × internal difficulty |
|---|---:|
| Guided practice | 20 |
| Independent competency check | 20 |
| Transfer and application | 20 |
| Retention check | 20 |
| **Total** | **80** |

There are 10 internal difficulty levels. The learner sees only three friendly bands; the underlying 1–10 level is never exposed as an ability label:

| Internal levels | Student-facing label |
|---|---|
| 1–3 | Basic |
| 4–7 | Medium |
| 8–10 | Expert |

The mapping is an initial presentation grouping, not a fixed judgement of a learner's ability. Calibration is based on the nine-axis difficulty vector and reviewed item characteristics. It must not be inferred from numeric size alone.

**Per microtopic target:** 10 internal levels × 4 purposes × 20 = **800 questions**.

The source-controlled working taxonomy in `src/data/mathTopicCatalog.ts` contained 132 granular Mathematics entries: 128 MOE-aligned microtopics, 3 textbook-supported extensions, and 1 enrichment candidate. During legacy-question mapping, a distinct P5 Standard remaining-fraction/unit-method microtopic was identified and added as a fourth textbook-supported extension. The current taxonomy therefore contains 133 entries: 128 MOE-aligned, 4 textbook-supported extensions and 1 enrichment candidate. At that taxonomy size, the full planning target is:

- MOE-aligned: 128 × 800 = **102,400 questions**.
- Textbook-supported extensions: 3 × 800 = **2,400 questions**.
- Enrichment candidate: 1 × 800 = **800 questions**.
- **Current 133-entry working taxonomy: 106,400 questions.**

The current source-controlled taxonomy is present and versioned in `src/data/mathTopicCatalog.ts`; the source register and scope classifications are documented in `docs/singapore-primary-maths-topic-taxonomy.md`. The separate official MOE catalogue contains 92 topic records and detailed outcome statements. The taxonomy deliberately distinguishes MOE-aligned microtopics from textbook-supported extensions and enrichment. Do not confuse official MOE topics, official outcome statements, platform-authored microtopics, textbook-supported extensions and enrichment.

## 2. Research and curriculum authority

The authoritative curriculum baseline is the Singapore MOE *Primary Mathematics Syllabus*, updated October 2025. It confirms P1–P4 common Mathematics and separate P5–P6 Standard/Foundation pathways, and organises content into Number and Algebra, Measurement and Geometry, and Statistics. The 2021 syllabus applies to P6 from 2026. See the source register below.

Publisher table-of-contents material from Marshall Cavendish / Primary Mathematics Standards Edition and My Pals Are Here! may be used to discover additional concept breakdowns, teaching sequences and useful representations. These materials are **secondary research aids**, not MOE authority. A publisher heading may become:
- an MOE-aligned microtopic only when it elaborates an official outcome without expanding the scope;
- a textbook-supported extension when it is useful but not explicitly required by the MOE outcome;
- enrichment when it goes beyond the intended grade/pathway scope.

Never copy textbook questions, worked examples, diagrams or proprietary wording. Create original questions and explanations. Record the source title/edition and the exact reason for the classification.

## 3. Topic-by-topic workflow

For every official topic and every proposed microtopic:

1. Preserve the exact official topic ID, cohort, pathway, strand, PDF page, syllabus version and outcome references.
2. Split each outcome into assessable knowledge components and observable skills. Capture every listed sub-point, representation, operation, context and constraint (including no-calculator restrictions).
3. Research relevant publisher contents and other reputable educational references to identify missing concept distinctions, common representations and sequencing. Do not use publisher content to override MOE scope.
4. Create a microtopic record with stable ID, parent official topic, exact outcome reference(s), classification, source evidence, prerequisite links, concept tags, skill tags and coverage status.
5. Build questions for each internal difficulty level 1–10 and each of the four purposes, with at least 20 distinct items in every cell.
6. Vary the mathematical idea being evidenced, representation, response format, reasoning pathway, context, number structure, misconception probe and language demand. Avoid superficial number swaps and near-duplicate templates.
7. Validate mathematical correctness, accepted equivalent answers, deterministic evaluator, worked solution, hints, misconception tags, grade/pathway scope and accessibility.
8. Run duplicate and near-duplicate detection across all purposes and difficulty levels. A single question must not be counted in multiple purpose cells merely by relabelling it.
9. Keep AI-generated material in draft/review. Human curriculum and mathematical review is required before publication.
10. Complete and report one microtopic before moving to the next.

## 4. Purpose-specific design

- **Guided practice:** scaffolded sequence from recognition and representation to independent execution; hints should progressively reveal a strategy without exposing the answer.
- **Independent check:** fresh, unassisted evidence of the target skill; not a clone of the guided item.
- **Transfer:** same underlying learning objective in a meaningfully new representation, context or problem structure. Stay within the grade/pathway's taught prerequisites.
- **Retention:** delayed retrieval after an interval; use varied items and avoid treating one failed attempt as proof of forgetting.

Diagnostic sampling, targeted diagnosis and teaching/explanation tasks remain additional task purposes in the platform. They are not substitutes for any of these four minimum pools and are not counted toward the 80-question target.

## 5. Difficulty calibration

Use all nine axes in `DifficultyVector`: number complexity, steps, abstraction, representation, context familiarity, reasoning demand, language load, scaffolding and transfer demand. Each axis currently uses a 1–4 value. The internal difficulty level 1–10 is a reviewed aggregate calibration, not a student self-rating and not a simple alias for the three student-facing labels.

For each microtopic, difficulty must progress in the cognitive demand appropriate to that skill. Keep all 10 levels meaningful; do not create ten artificial versions by merely increasing the numbers. The expert band must remain within the relevant curriculum pathway unless the item is explicitly classified as enrichment.

## 6. Current repository baseline and limitations

The current student-safe static catalogue has 43 published, active, non-quarantined question records across 12 granular microtopics. Purposes: 10 guided-practice, 11 independent-check, 11 transfer, 11 retention-check. The catalogue now carries an explicit `difficultyLevel` derived from the existing nine-axis difficulty vector for the legacy records. These legacy calibrations are mechanically derived and should be re-reviewed before the bank is considered complete. All 43 records now have microtopic mappings, including the newly added P5 Standard unit-method extension.

The current MOE catalogue in `src/data/moeSyllabus2025.ts` contains 92 official topic records and their official outcome statements. The expanded 133-entry taxonomy is in `src/data/mathTopicCatalog.ts`. The question bank still has only 43 eligible items across 11 microtopics, so all microtopics remain materially below the new minimum.

## 7. Automated coverage report

Run:

`bun run scripts/report-question-bank-topic-coverage.ts`

The report enumerates all 133 granular taxonomy entries and reports coverage for all ten internal difficulty levels and four required purposes. It does not credit missing difficulty levels, draft records, inactive records or quarantined records. The report is a gap calculation only; it does not certify content quality or educator approval.

## 8. Source register

- Singapore MOE, *Primary Mathematics Syllabus*, updated October 2025: https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- Marshall Cavendish / Primary Mathematics Standards Edition official publisher contents pages, including the 1A/1B, 2A/2B, 3A/3B, 4A/4B, 5A/5B and 6A/6B series. These are used only as supplementary taxonomy research and not as curriculum authority.
- My Pals Are Here! Primary Mathematics contents and learning materials, where publicly available, to be recorded by edition and level in the taxonomy source register before any extension is accepted.

**Status:** clarified target recorded. Existing catalogue is far below target; no topic/microtopic is certified complete under the corrected 20-per-purpose × 10-level rule.


## 9. First authoring batch — 28 December 2026

Created `content/drafts/question-bank/sg-math-p1-number-bonds/level-01.json` with **80 original draft questions** for the P1 Number Bonds and Part-Whole Relationships microtopic at internal difficulty level 1 (student-facing Basic): 20 guided-practice, 20 independent-check, 20 transfer and 20 retention-check items. Every draft has a deterministic evaluator field, worked solution, four-level hint ladder, misconception tag, representation metadata and explicit pending review states. Independent and retention items are marked to start unassisted.

The batch is intentionally `unpublished_draft` and requires curriculum, mathematics and hint-leak review. It does not increase the published/student-eligible question count. A validator script `scripts/validate-question-bank-drafts.ts` and command `bun run question-bank:validate-drafts` have been added; Cloud CI is configured to run this validation. The first batch is one of ten internal levels for one microtopic, not completion of that microtopic's 800-question target.


## 10. P1 Number Bonds draft progress — 28 December 2026

Six internal difficulty batches are now authored for `sg-math-p1-number-bonds`: Levels 1–3 (Basic) and Levels 4–6 (Medium). Each level has exactly 20 guided-practice, 20 independent-check, 20 transfer and 20 retention-check questions: **480 original draft items total**. The batch files are under `content/drafts/question-bank/sg-math-p1-number-bonds/`.

A cross-batch manual validation pass confirmed 20 items in every purpose pool, no exact duplicate prompts under operator-preserving normalization, complete hint ladders, answer/evaluator consistency, and no direct numeric answer cue in guided/transfer hints under the draft leak heuristic. This is a content-authoring check, not independent mathematical/editorial approval. All 480 remain unpublished and require curriculum, mathematics and hint-leak review. The P1 Number Bonds microtopic still needs Levels 7–10 (320 further drafts) before its 800-item target is reached.
