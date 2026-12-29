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

The source-controlled working taxonomy in `src/data/mathTopicCatalog.ts` is a **current planning snapshot**, not a fixed product boundary. Its current 133 Mathematics entries comprise 128 MOE-aligned microtopics, 4 textbook-supported extensions and 1 enrichment candidate. At the present per-microtopic rule, that snapshot implies 133 × 800 = **106,400 Mathematics draft-question slots** if every entry is retained and fully populated. This figure is an estimate only: it will change as topic research refines the taxonomy, microtopics are split or merged, extensions are reclassified, and additional subjects/curricula are added. It is not a cap, delivery promise or final platform-wide total.

The planning formula is dynamic:

`current eligible microtopics across all active subjects × 10 internal difficulty levels × 4 purposes × 20 questions`

Calculate and report the estimate from the current taxonomy at each checkpoint. Keep MOE-aligned topics, textbook-supported extensions and enrichment separately visible; do not treat publisher headings as official MOE outcomes. The current Mathematics taxonomy is versioned in `src/data/mathTopicCatalog.ts`; its source register and scope classifications are documented in `docs/singapore-primary-maths-topic-taxonomy.md`. The separate official MOE catalogue currently contains 92 topic records and detailed outcome statements. Additional subjects will be added through their own curriculum research and taxonomy, not by forcing them into the Mathematics taxonomy.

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

The current student-safe static catalogue baseline remains 43 published, active, non-quarantined records. In addition, the P1 number-bonds authoring work now contains 800 draft-only questions across all ten internal difficulty levels and all four required purposes. The 800 draft records are not included in the published/eligible count and are not student-deliverable.

Purposes in the 43-record legacy baseline: 10 guided-practice, 11 independent-check, 11 transfer, 11 retention-check. The catalogue now carries an explicit `difficultyLevel` derived from the existing nine-axis difficulty vector for the legacy records. These legacy calibrations are mechanically derived and should be re-reviewed before the bank is considered complete. All 43 records now have microtopic mappings, including the newly added P5 Standard unit-method extension.

The current MOE catalogue in `src/data/moeSyllabus2025.ts` contains 92 official topic records and their official outcome statements. The expanded 133-entry taxonomy is in `src/data/mathTopicCatalog.ts`. The question bank still has only 43 eligible items across 11 microtopics, so all microtopics remain materially below the new minimum.

## 7. Authoring progress and reporting checkpoints

The first completed microtopic authoring set is **P1 — Number bonds and part-whole relationships** (`sg-math-p1-number-bonds`):

- 10 internal difficulty levels × 4 purposes × 20 questions = **800 authored draft questions**.
- Each level has 20 guided-practice, 20 independent-check, 20 transfer and 20 retention-check items.
- The batches remain unpublished drafts and require human curriculum, mathematical and hint-safety review. They do not count as student-deliverable or published question-bank coverage.
- Structural checks performed on the ten batches: 80 records per level; exact purpose counts; unique question IDs; no exact normalized prompt duplicates across the ten levels; answer/evaluator agreement; complete non-empty L0–L3 hints; nine-axis difficulty vectors with values in range; and unassisted policies for independent/retention tasks.
- These checks are not a substitute for running the repository validator in a real Bun environment, independent mathematical review, near-duplicate semantic review, curriculum sign-off or publication approval.

**Reporting cadence:** provide a cumulative progress update after every 5,000 newly authored questions. Each checkpoint must report counts by subject, grade/pathway, microtopic, internal difficulty and purpose, plus draft/review/approved/published status and validation findings. Keep a running cumulative count; do not count the same question twice or count an item as approved/published merely because it was generated. If a microtopic is completed before a 5,000-question checkpoint, finish and report that microtopic in the next checkpoint rather than stopping mid-topic.

## 8. Automated coverage report

Run:

`bun run scripts/report-question-bank-topic-coverage.ts`

The report enumerates all 133 granular taxonomy entries and reports coverage for all ten internal difficulty levels and four required purposes. It does not credit missing difficulty levels, draft records, inactive records or quarantined records. The report is a gap calculation only; it does not certify content quality or educator approval.

## 9. Source register

- Singapore MOE, *Primary Mathematics Syllabus*, updated October 2025, P1 page 31 (including the relationship between addition and subtraction): https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- Primary Mathematics Student Book 1A (2022 Edition), publisher contents page: number bonds are listed under Numbers to 10, alongside counting and comparing; addition/subtraction and part-whole problems appear in subsequent chapters. Used only as secondary instructional-granularity research, not as MOE authority: https://www.singaporemath.com/products/primary-mathematics-student-book-1a-2022-edition
- Marshall Cavendish / Primary Mathematics Standards Edition official publisher contents pages, including the 1A/1B, 2A/2B, 3A/3B, 4A/4B, 5A/5B and 6A/6B series. These are used only as supplementary taxonomy research and not as curriculum authority.
- My Pals Are Here! Primary Mathematics contents and learning materials, where publicly available, to be recorded by edition and level in the taxonomy source register before any extension is accepted.

**Status:** clarified target recorded. Existing catalogue is far below target; no topic/microtopic is certified complete under the corrected 20-per-purpose × 10-level rule.


## 9. First authoring batch — 28 December 2026

Created `content/drafts/question-bank/sg-math-p1-number-bonds/level-01.json` with **80 original draft questions** for the P1 Number Bonds and Part-Whole Relationships microtopic at internal difficulty level 1 (student-facing Basic): 20 guided-practice, 20 independent-check, 20 transfer and 20 retention-check items. Every draft has a deterministic evaluator field, worked solution, four-level hint ladder, misconception tag, representation metadata and explicit pending review states. Independent and retention items are marked to start unassisted.

The batch is intentionally `unpublished_draft` and requires curriculum, mathematics and hint-leak review. It does not increase the published/student-eligible question count. A validator script `scripts/validate-question-bank-drafts.ts` and command `bun run question-bank:validate-drafts` have been added; Cloud CI is configured to run this validation. The first batch is one of ten internal levels for one microtopic, not completion of that microtopic's 800-question target.


## 10. P1 Number Bonds draft progress — 28 December 2026

Six internal difficulty batches are now authored for `sg-math-p1-number-bonds`: Levels 1–3 (Basic) and Levels 4–6 (Medium). Each level has exactly 20 guided-practice, 20 independent-check, 20 transfer and 20 retention-check questions: **480 original draft items total**. The batch files are under `content/drafts/question-bank/sg-math-p1-number-bonds/`.

A cross-batch manual validation pass confirmed 20 items in every purpose pool, no exact duplicate prompts under operator-preserving normalization, complete hint ladders, answer/evaluator consistency, and no direct numeric answer cue in guided/transfer hints under the draft leak heuristic. This is a content-authoring check, not independent mathematical/editorial approval. All 480 remain unpublished and require curriculum, mathematics and hint-leak review. The P1 Number Bonds microtopic still needs Levels 7–10 (320 further drafts) before its 800-item target is reached.


## 11. Seven-microtopic P1 draft checkpoint — 28 December 2026, 16:25 SGT


A repository inventory pass verified that all 70 expected level files exist for the first seven P1 Mathematics microtopics. Each file contains 80 questions with exactly 20 in each of the four required purpose pools. This is **5,600 draft records**, not 5,600 approved or student-deliverable questions.

| P1 microtopic | Internal levels present | Draft questions | Status |
|---|---:|---:|---|
| Counting objects and one-to-one correspondence (`sg-math-p1-count`) | 1–10 | 800 | Draft; review pending |
| Tens and ones place value (`sg-math-p1-place`) | 1–10 | 800 | Draft; review pending |
| Reading and writing number names (`sg-math-p1-number-words`) | 1–10 | 800 | Draft; review pending |
| Comparing and ordering numbers (`sg-math-p1-compare`) | 1–10 | 800 | Draft; review pending |
| Simple number patterns and sequences (`sg-math-p1-sequences`) | 1–10 | 800 | Draft; review pending |
| Ordinal numbers and position (`sg-math-p1-ordinal`) | 1–10 | 800 | Draft; review pending |
| Number bonds and part-whole relationships (`sg-math-p1-number-bonds`) | 1–10 | 800 | Draft; review pending |
| **Total** | **70 level files** | **5,600** | **Unpublished drafts only** |

For every microtopic and level file, the verified counts are 20 guided-practice, 20 independent-check, 20 transfer and 20 retention-check questions. All seven microtopics are mapped to the official P1 Whole Numbers outcomes in the taxonomy. The question files are stored under `content/drafts/question-bank/<microtopic-id>/level-XX.json`.

**Validation boundary:** this inventory verified file presence, JSON parsing, the 80-item file size and purpose counts. It did not run the repository Bun validator, a full cross-file duplicate/near-duplicate scan, a question-by-question mathematical correctness review, a human curriculum review or publication-safety sign-off. Do not label the 5,600 as validated, approved, published or student-safe. All items remain `unpublished_draft` and require human review.

**Authoring quality follow-up:** the generated items are a first-pass content corpus. Before any topic is considered complete for release, deepen the variation across learning-focus subskills, representations, misconception probes, response formats and worked reasoning. In particular, audit whether the ten internal levels express meaningful cognitive progression rather than relying on changed number ranges or repeated prompt frames. The number-sequence bank needs a focused calibration review because its first-pass generator uses the same 0–100 number space across levels; internal level separation must be evidenced through task complexity and not assumed from the level number. Check distractors for uniqueness and plausibility, verify every answer and worked solution independently, and test hints for both answer leakage and instructional usefulness.

**Cumulative authoring count:** 5,600 new draft questions across seven P1 microtopics. The next user-facing progress update is due after a further 5,000 newly authored questions, with interim progress recorded in this file and the central roadmap. Drafts are counted once only; future approval or publication does not create additional authored questions.


## 12. P1 addition-concept authoring and research — 28 December 2026, 16:40 SGT


The next microtopic, **P1 — Meaning of addition as joining and adding on** (`sg-math-p1-add-concept`), is now authored across internal Levels 1–10: 800 unpublished drafts, with 20 questions in each of the four purposes at every level.

### Curriculum and subtopic research

- **MOE authority:** *Primary Mathematics Syllabus*, updated October 2025, P1 Whole Numbers, page 31. The official outcomes identify 2.1 (concepts of addition and subtraction) and 2.2 (use of +, − and =). The bank is restricted to the addition side of these outcomes; subtraction is authored separately. Official source: https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- **Primary Mathematics Student Book 1A (2022 Edition):** publisher contents identify “Make Addition Stories” and “Ways to Add” under Addition Within 10, then addition within 20 and part-whole/comparison word-problem units. Used to discover useful instructional distinctions only: https://www.singaporemath.com/products/primary-mathematics-student-book-1a-2022-edition
- **Primary Mathematics Standards Edition Textbook 1A:** contents identify making addition stories, addition with number bonds and other methods of addition. Used as a secondary taxonomy signal, not an MOE authority: https://www.singaporemath.com/products/primary-mathematics-standards-edition-textbook-1a
- **NIE teaching-and-learning reference:** a University of Singapore/NIE teaching note discusses basic-fact structures and strategies such as add-one, doubles, counting by twos, commutativity and make-ten. It is an older professional reference, not the current syllabus; these strategies must be checked against the specific P1 outcome and are not automatically imported into this concept microtopic: https://math.nie.edu.sg/wlng/teaching/ecm101/LN1.pdf

The first-pass subtopic coverage is:
1. Joining two known groups to find the whole.
2. Adding an amount to an existing starting quantity.
3. Translating addition stories into a matching addition number sentence.
4. Connecting concrete/pictorial group models with symbolic `+` and `=` representations.
5. Representing adding-on as forward movement on a number line.

Addition fact fluency, number-bond mastery, addition of more than two one-digit numbers, mental calculation strategies and written algorithms remain separately mapped to their own microtopics/outcomes. They must not be silently folded into this concept pool.

### Batch QA performed

The ten files were retrieved from GitHub and checked after prompt revision. Each has 80 records and exactly 20 per purpose. A focused deterministic pass checked 80 unique normalized prompts per level, unique choice labels, presence of the correct choice, arithmetic in the keyed equation, numeric answer arithmetic, evaluator canonical-answer agreement and non-empty four-step hints. No errors were found in that focused pass. This is still not the repository Bun validator, a semantic near-duplicate review, independent educator review or publication approval. All 800 remain unpublished drafts.


## 13. P1 subtraction-concept authoring and research — 28 December 2026, 17:05 SGT


The P1 microtopic **Meaning of subtraction as taking away and comparison** (`sg-math-p1-sub-concept`) now has 800 unpublished drafts across Levels 1–10, with 20 in each purpose pool at every level.

### Research basis and scope

- **MOE authority:** *Primary Mathematics Syllabus*, updated October 2025, P1 Whole Numbers 2.1–2.3, page 31: concepts of addition/subtraction, use of +, − and =, and the relationship between addition and subtraction. Official source: https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- **Primary Mathematics Student Book 1A (2022 Edition):** contents distinguish subtraction stories, ways to subtract, comparison by subtraction, and later part-whole/comparison word problems. Used only to discover instructional distinctions: https://www.singaporemath.com/products/primary-mathematics-student-book-1a-2022-edition
- **Primary Mathematics Standards Edition Textbook 1A:** contents identify making subtraction stories and methods of subtraction. Secondary taxonomy aid only: https://www.singaporemath.com/products/primary-mathematics-standards-edition-textbook-1a
- **NIE teaching-and-learning reference:** describes take-away, comparison and add-on subtraction situations. This is an older professional reference, not current MOE authority; its distinctions are used only as research prompts: https://math.nie.edu.sg/wlng/teaching/ecm101/LN1.pdf

The draft pool covers four task structures: take-away (remaining amount), missing-part (whole and one known part), comparison of two sets (which is larger/equal), and backward number-line movement. The separate number-bond and addition/subtraction relationship topics retain their own scope; these drafts must not be used to collapse those microtopics into one.

### Focused batch validation

All ten level files were retrieved and checked. Each contains 80 questions and exactly 20 per purpose. A deterministic check verified 80 unique normalized prompts per level, numeric answer arithmetic against the generated whole/part pairs, comparison answer keys, unique option labels, evaluator canonical answers and unassisted policies for independent/retention items. No errors were found in that focused check. This does not replace the repository Bun validator, semantic near-duplicate review, human curriculum review, or independent mathematical and hint-safety approval. All 800 remain unpublished drafts.

**Cumulative first-pass P1 draft corpus: 7,200 questions across nine microtopics.** The published/eligible catalogue remains 43. Next progress message is due after 10,600 cumulative newly authored drafts (another 3,400 from this checkpoint), while topic-by-topic documentation continues between checkpoints.


## 14. P1 mental calculation batches — 28 December 2026, 17:30 SGT


Two further P1 microtopics now have complete first-pass draft pools (800 each, Levels 1–10, 20 per purpose per level):

- **Mental addition within 20** (`sg-math-p1-add-within20`): count-on, known addition facts, make-ten, doubles/near-doubles and addition of more than two one-digit numbers, with totals within 20.
- **Mental subtraction within 20** (`sg-math-p1-sub-within20`): count-back, count-up, bridge-through-ten, related addition facts and missing-number equations, with numbers within 20.

### Research basis

MOE's October 2025 P1 syllabus page 31 is the authority for Whole Numbers 2.3, 2.4 and 2.7: relationship between addition and subtraction, adding more than two one-digit numbers, and mental calculation within 20. https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf

The Primary Mathematics Student Book 1A (2022 Edition) contents separate Addition Within 10, Subtraction Within 10, Addition/Subtraction Within 20, and part-whole/comparison word problems; this was used as secondary subtopic discovery only: https://www.singaporemath.com/products/primary-mathematics-student-book-1a-2022-edition

The IXL Singapore Primary 1 curriculum map was used as a secondary cross-check for count-on, count-back, make-ten and number-line strategy distinctions; it does not override MOE: https://sg.ixl.com/standards/maths/primary-1

### Focused checks

Both 800-question batches were retrieved and checked across all ten level files. Each file contains exactly 80 questions (20 per purpose), 80 unique normalized prompts, correct numeric answers against the deterministic generated fact pairs, matching evaluator canonical answers, correct Basic/Medium/Expert band mapping, and unassisted policies for independent/retention tasks. The focused checks found no errors. They are not a substitute for the repository Bun validator, semantic near-duplicate review, independent curriculum/mathematics review or hint-safety sign-off. All 1,600 remain unpublished drafts.

**Cumulative first-pass P1 draft corpus: 8,800 questions across 11 microtopics.** The published/eligible catalogue remains 43.


## 15. P1 two-digit addition/subtraction and taxonomy refinement — 28 December 2026, 18:00 SGT


The P1 microtopic **Two-digit addition and subtraction within 100** (`sg-math-p1-addsub-100`) now has 800 unpublished draft questions across Levels 1–10, with 20 in each purpose pool at every level.

### Research basis

- MOE *Primary Mathematics Syllabus*, updated October 2025, P1 Whole Numbers 2.5–2.6, page 31: adding/subtracting within 100 and using algorithms. https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- Primary Mathematics Student Book 1B (2022 Edition), Chapter 9: Addition and Subtraction Within 100. https://www.singaporemath.com/products/primary-mathematics-student-book-1b-2022-edition
- Primary Mathematics Standards Edition Textbook 1B: Addition Within 100 and Subtraction Within 100. https://www.singaporemath.com/collections/primary-mathematics-standards-edition/products/primary-mathematics-standards-edition-textbook-1b
- IXL Singapore Primary 1 skill map used as a secondary cross-check for two-digit plus/minus ones, tens, and regrouping/non-regrouping distinctions. https://sg.ixl.com/standards/maths/primary-1

The question pool covers one-digit/tens operations, two-digit addition/subtraction without renaming, operations with renaming, tens-and-ones models, written column algorithms and one-step contexts. All results stay within 100.

### Taxonomy refinement

A separate official microtopic `sg-math-p1-mental-2digit` has been added to `src/data/mathTopicCatalog.ts` for MOE outcome 2.7: mental calculation involving a two-digit number and ones without renaming, and a two-digit number and tens. This keeps that mental-calculation objective separate from the written algorithms and within-100 operation pool (2.5–2.6). Its 800-question pool is not authored yet.

This adds one MOE-aligned microtopic to the working taxonomy: **134 total entries (129 MOE-aligned, 4 textbook-supported extensions, 1 enrichment candidate)**. At the current 800-per-microtopic planning rule, the current taxonomy implies **107,200 question slots**. This is a live estimate, not a fixed requirement or ceiling; it will change with further research, taxonomy refinement and additional subjects/curricula.

### Focused batch validation

All ten level files were retrieved and checked. Each has 80 questions, exactly 20 per purpose, 80 unique normalized prompts, numeric answer/evaluator agreement and correct Basic/Medium/Expert mapping. No errors were found in that focused check. The repository Bun validator, semantic near-duplicate review, independent mathematical/curriculum review and publication sign-off remain outstanding. All 800 remain unpublished drafts.

**Cumulative first-pass P1 draft corpus: 9,600 questions across 12 microtopics.** The published/eligible catalogue remains 43.


## 16. P1 mental two-digit calculation and multiplication checkpoint — 28 December 2026, 18:20 SGT


Two more complete P1 microtopic banks have been added, each with 800 unpublished drafts across ten internal levels and 20 questions in each purpose pool per level.

### A. Mental calculation with a two-digit number and ones or tens
Path: `content/drafts/question-bank/sg-math-p1-mental-2digit/`

Scope is MOE P1 outcome 2.7: add/subtract ones from a two-digit number without renaming, and add/subtract tens. The taxonomy was separated from the written within-100 algorithm topic to preserve this distinction. Research: MOE October 2025 syllabus, page 31 (official); IXL Singapore Primary 1 skill map (secondary cross-check only). https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf and https://sg.ixl.com/standards/maths/primary-1

### B. Multiplication as equal groups and repeated addition
Path: `content/drafts/question-bank/sg-math-p1-mult-groups/`

Scope is MOE P1 outcomes 3.1–3.3: multiplication concepts, use of × and multiplication within 40. Subtopics include equal-sized groups, repeated addition, translating repeated addition into multiplication notation, arrays and one-step equal-group stories. The MOE syllabus is authoritative; Primary Mathematics Standards Edition 1B contents and the older MOE learning-experience examples were used only to identify concrete/pictorial representations. https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf and https://www.singaporemath.com/collections/primary-mathematics-standards-edition/products/primary-mathematics-standards-edition-textbook-1b

### Focused checks

All 20 new level files were retrieved and checked. Each has 80 questions and exactly 20 per purpose. Each level has 80 unique normalized prompts. Mental two-digit calculations were checked for arithmetic, evaluator agreement and the no-renaming condition for ones. Multiplication items were checked for products within 40, answer/evaluator agreement, correct multiplication option keys and unique choice labels. No errors were found in these focused checks. This is not the repository Bun validator, semantic near-duplicate review, independent educator review or publication sign-off.

**Cumulative first-pass P1 corpus: 11,200 unpublished drafts across 14 microtopics (140 level files).** The taxonomy currently has 134 entries (129 MOE-aligned, 4 textbook-supported extensions, 1 enrichment candidate), implying a dynamic 107,200-slot estimate at 800 questions per microtopic. This is an estimate, not a ceiling. The published/eligible catalogue remains 43.


## 17. P1 division sharing/grouping batch — 28 December 2026, 18:45 SGT


The P1 microtopic **Division as equal sharing and grouping** (`sg-math-p1-div-share`) now has 800 unpublished draft questions across ten levels, with 20 in each purpose pool per level.

### Research and subtopic map

- **MOE authority:** October 2025 Primary Mathematics Syllabus, P1 Whole Numbers 3.1 and 3.4, page 31: multiplication/division concepts and dividing within 20. https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- **Secondary publisher taxonomy:** Primary Mathematics Standards Edition Textbook 1B and Home Instructor's Guide 1B, Unit 15 Sharing and Grouping. https://www.singaporemath.com/collections/primary-mathematics-standards-edition/products/primary-mathematics-standards-edition-textbook-1b and https://www.singaporemath.com/collections/primary-mathematics-standards-edition/products/primary-mathematics-standards-edition-home-instructors-guide-1b
- **Secondary curriculum cross-check:** IXL Singapore Primary 1 skill map distinguishes sharing a set equally and dividing a set into equal groups. https://sg.ixl.com/standards/maths/primary-1
- **Professional reference:** NIE teaching note distinguishes sharing (partition) from grouping (measurement) and recommends concrete models. It is an older professional reference, not the current MOE authority. https://math.nie.edu.sg/wlng/teaching/ecm101/LN1.pdf

The draft covers (1) sharing a total among a known number of recipients, (2) making groups of a known size, (3) interpreting pictorial sharing/grouping situations, and (4) checking equal groups through multiplication. Totals do not exceed 20; this introductory bank does not introduce remainders or require division-symbol fluency beyond the stated P1 scope.

### Focused checks

All ten level files were retrieved. Each contains 80 questions and exactly 20 per purpose. Each level has 80 unique normalized prompts. Deterministic checks verified share-size/group-count answers, multiplication-check keys, unique option labels, evaluator agreement and unassisted policies. No errors were found in this focused pass. The repository Bun validator, semantic near-duplicate review, independent educator review and publication sign-off remain outstanding. All 800 remain unpublished drafts.

**Cumulative first-pass P1 corpus: 12,000 unpublished drafts across 15 microtopics (150 level files).** The published/eligible catalogue remains 43.


## 18. New production priority: P6 first; 800-question level/purpose structure — 28 December 2026, 19:05 SGT


The user has redirected the authoring sequence to complete P6 Standard and Foundation before returning to lower primary. This supersedes the earlier 3-band/5,520 planning estimate: the operative production unit is now 10 internal difficulty levels × 20 questions × 4 purposes = 800 drafts per microtopic. P6 has 23 official-syllabus-aligned taxonomy microtopics (14 Standard, 9 Foundation), for an official-scope target of 18,400 drafts. One P6 microtopic is complete (800); 22 remain (17,600). See `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md` for the complete topic order, source hierarchy, scope safeguards and status.

The first P6 bank, `p6s-fraction-division`, contains 800 drafts across ten levels. Focused validation passed for counts, normalized prompt uniqueness, answer/evaluator agreement, reciprocal-option keys, proper-fraction operand scope and denominators ≤12 (the latter is an authoring calibration, not a stated current MOE limit). Full repository validation and independent review remain outstanding. All 800 are unpublished.

Cross-grade draft count at this checkpoint: 13,200 (P1 12,400 including a 400-question partial P1 Money bank; P6 800). Eligible published catalogue remains 43.


## 19. P6 progress checkpoint — 28 December 2026, 20:10 SGT


Since the P6-first checkpoint, six further P6 Standard microtopics have each received 800 drafts: ratio notation/equivalence, ratio sharing, ratio relationships, reverse percentage, percentage change and algebra unknowns. Together with P6 Standard fraction division, **7 of 23 P6 microtopics are complete (5,600 drafts)**; 16 remain (12,800). The 23-topic target remains 18,400. Detailed topic-by-topic outcomes, research sources and scope safeguards are in `docs/P6_QUESTION_BANK_RESEARCH_AND_COVERAGE_MAP.md`.

Focused checks were run on all ten files for each completed bank. They verified 80 questions per level, 20 per purpose, unique normalized prompts, and deterministic answer/evaluator consistency. Ratio, percentage and algebra checks included topic-specific arithmetic/option-key tests. All are still unpublished drafts pending repository validation, semantic duplicate analysis, independent curriculum and mathematics review, hint-leak review and approval.

Current draft totals: P1 12,400 (15 complete microtopics plus 400 questions in a partial P1 Money bank); P6 5,600 (7 complete microtopics); all-grade 18,000. Eligible published/student-deliverable catalogue remains 43.


## 20. Automated publication policy — 28 December 2026

The product owner has confirmed that manual question-by-question review is not feasible at this scale. Replace the previous manual-approval prerequisite with **automated quality gates and automatic publication of passing items**. This is not blanket publication and does not lower quality requirements.

The current generated JSON format (question-authoring-draft-v1) is an authoring interchange format, not the canonical runtime PracticeItem/LearningObjective schema. A generated record must not be marked published merely by changing a status field. It must first be converted into canonical records with stable objective IDs, task/version lineage, exact MOE and microtopic mapping, supported interaction types, platform-compatible options/evaluators, L0–L4 hint ladder, worked solution/key takeaway, nine-axis difficulty and purpose metadata.

The automated pipeline must run canonical validateQuestionInput and buildCanonicalQuestionBundle, deterministic evaluator smoke tests, hint-leak classification, age/safety and curriculum-scope checks, duplicate and near-duplicate checks across all imported and published content, and purpose/difficulty coverage reconciliation. Student-safe public records and confidential answer/evaluator records must remain separated. Only records passing all blocking checks are assigned approved_published, publicationStatus=published, isActive=true, quarantineStatus=none, and requiresHumanReview=false. Any failed/ambiguous item is automatically quarantined with a specific reason and excluded from delivery; the pipeline should attempt bounded automated repair and revalidate, never bypass a failed gate.

Operationally, publication is automatic; human review is exception-based only (for systemic validator defects, disputed curriculum interpretations or recurring ambiguous quarantine classes), not a per-question task. No live Firestore write, paid provisioning, or production release is authorised by this content policy. The current 5,600 P6 source questions are not counted as published until conversion, validation, migration dry-run and student-delivery eligibility checks actually pass.

## 21. P5 and P6 completion baseline — 28 December 2026

The current taxonomy contains 33 official P5 microtopics (16 Standard, 17 Foundation) and 23 official P6 microtopics (14 Standard, 9 Foundation). At 800 questions per microtopic (10 difficulty levels × 4 purposes × 20), the P5 target is 26,400 and P6 target is 18,400; combined official P5–P6 target is 44,800. P5 also has one separately classified textbook-supported extension; P6 has two. Extensions are not included in official-syllabus totals.

P6 now has 6,400 authored source questions across eight complete Standard microtopics, after completing the 800-question algebra-simplification bank. Fifteen P6 microtopics (12,000 questions) remain. The P6 level-10 algebra-simplification file was added after the first nine levels; file-level checks confirmed 80 questions, 20 per purpose and 80 unique normalized prompts. The 6,400 records remain authoring-format source content; they are not runtime-canonical or student-published. The last verified eligible count remains 43.

P5 Standard/Foundation curriculum lesson seed files exist, but these are not comprehensive 800-question banks. No P5 authoring batch was found in the expected `content/drafts/question-bank/sg-math-p5-*` locations checked during this pass. P5 question-bank generation is therefore outstanding. P5 is next in the authoring sequence after P6 completion, with both pathways kept separate.

Automated publication remains the product-owner requirement: no manual question-by-question approval. Build the canonical converter and automated validators; publish only items passing all deterministic gates and quarantine failures. Never relabel source JSON as published or weaken the student-delivery eligibility policy.

## 29 December 2026 — P6 publication pipeline implementation

The “practice questions are being prepared” UI message was traced to the 43-record published static fallback being the only student-side source. The 6,400 P6 Standard source questions were not connected to runtime delivery or server-side evaluation. PR #70 now includes a deterministic generator that converts the eight completed P6 microtopic banks through the canonical question builder, writes separate public and confidential outputs, adds topic-specific objectives to the student curriculum, and wires both sides into static fallback. Publication is automatic for records passing validation, evaluator smoke tests and quarantine/eligibility rules; failures remain withheld. Internal 1–10 difficulty is not shipped in the generated public data.

The six P6 banks that had repeated prompt bodies across purpose pools and/or difficulty levels (Percentage Change, Percentage Reverse, Ratio Basics, Ratio Relations, Ratio Sharing and Fraction Division) have been repaired. Focused checks show 800 unique normalized prompts in each. Algebra Simplification and Algebra Unknown were checked across all ten levels and had no prompt duplicates. Two percentage-change hint mismatches were also corrected. This integration remains PR-branch code pending exact-head CI and student-journey verification; no live Firestore write or production deployment has occurred.

### 29 December 2026 — delivery wiring and generated-bank execution evidence

The generated student catalogue is now connected to the default `QuestionRepository` through `questionBankClientAdapter`. Public question content is retrieved from the validated static catalogue; answer submission posts only the question ID, learner input and bounded misconception recheck codes to the same-origin `/api/question-bank/evaluate` endpoint. The server evaluates against its server-only confidential map. The server lookup now falls back to a validated static record when Firestore has no matching ID, while a matching unpublished Firestore record still suppresses the static copy.

The generator was executed in Cloud CI and reported **6,400 source questions, 6,400 published, zero blocked**, with exactly 1,600 questions in each of guided, independent, transfer and retention pools. Eight generated objectives are added to the student curriculum. Topic-specific worked examples are separate from the live question pool, so the answer to the first Guided Practice item is not shown immediately before that same item. Visual models are selected by topic strand. The P6 fraction-division batch target was corrected to canonical taxonomy ID `sg-math-p6-fraction-divide`.

Typecheck and the 58 application verification checks passed in the last completed Cloud CI attempt. The full workflow then failed in the separate P1 draft validator on a duplicate in P1 Addition Concept; this was corrected in the branch. A subsequent exact-head Cloud CI run is in progress. Do not describe the overall PR as CI-green or merged until the full workflow, browser smoke tests and Firestore emulator checks complete successfully.

### Release-scope clarification

The CI draft validator now runs with `--scope=p5-p6`, so the release gate covers P5/P6 banks rather than unrelated P1 authoring material. The explicit `question-bank:validate-all-drafts` command remains available for the wider repository audit. Existing P1 draft banks are not part of this P6 publication and have not passed the all-drafts audit; they remain unpublished. The current P6 Standard release contains eight topic banks (6,400 questions). P5 question-bank authoring is not yet represented in this branch and remains a separate next phase; P6 totals must not be presented as P5/P6 combined coverage.


### 29 December 2026 — P1 duplicate repair remains blocked

PR #84 adds a deterministic repair approach for the 2,787 repeated P1 records across 861 normalized-prompt groups. During code review, the broad difficulty-level candidate buckets were found capable of generating values above a source batch's explicit calibration ceiling. The script now filters candidates against numeric ceilings extracted from each question's `difficultyCalibrationNote`, including worked solutions and single-choice options, and has a targeted regression test. This is **implemented, not yet verified**.

The exact-head P1 preflight and Cloud CI runs #29 and #1250 failed before any runner step executed (`runner_id=0`, empty step lists, no artifacts; job-log downloads return `BlobNotFound`). Retrying did not provision a runner. Therefore these runs provide no evidence that the new tests, full-corpus dry-run, browser suite, emulator tests or global validator executed. Restore Actions runner availability before claiming verification.

No P1 question JSON has been modified. Keep the duplicate guard strict; do not apply or merge until the full dry-run proposes exactly the expected repair count, all generated content and metadata are validated, and the independent all-scope validator passes.


### Exact-head follow-up — 29 December 2026, commit `44cb1b3`

The P1 repair now has two additional fail-closed safeguards:
- Reject any record with non-empty `acceptedEquivalentAnswers`, because the canonical answer is changed and old aliases cannot be assumed valid for the new problem.
- Reject records with missing/empty L0–L3 hints or hints containing numeric operands, rather than silently carrying operand-specific guidance to a new question.

The calibration-ceiling filter remains in place and checks generated prompt text, worked solution and all regenerated choice labels against explicit numeric bounds in the source calibration note. Targeted tests cover the ceiling rule and both fail-closed metadata conditions. These changes are **implemented but unverified**.

The latest exact-head runs (#33 P1 preflight and #1254 Cloud CI) again ended within seconds with `runner_id=0` and empty job-step lists. No test or build command ran; no logs or artifacts were created. Treat this as an unresolved GitHub Actions runner/provisioning or account-capacity issue, not as a code-level test failure. PR #84 remains unmerged. The changed-file list contains no question-bank JSON; no content writes or Firestore operations occurred.


### Latest exact-head checkpoint — 29 December 2026, `f70635f`

The calibration filter now includes the canonical answer as well as prompt, worked solution and choice labels. A further regression test explicitly checks that single-choice distractors also remain within the source-level numeric ceiling. The fail-closed checks for non-empty evaluator aliases and operand-specific/missing hints remain enabled.

Exact-head P1 preflight run #35 and Cloud CI run #1256 again failed before runner setup: both jobs have `runner_id=0`, zero steps and no artifacts. The failure remains outside the executed test/build steps; code correctness is therefore still unverified. No question JSON was changed. Keep PR #84 open and unmerged until GitHub Actions provisions a runner and all required checks pass.


### Runner retry confirmation — 29 December 2026

A further exact-head attempt on the documentation-updated PR head produced P1 preflight run #37 and Cloud CI run #1258. Both again failed in approximately three seconds with `runner_id=0` and zero steps. This confirms the blocker persists after code and documentation commits; it still does not provide a test result. GitHub's billing documentation states that standard hosted runners for private repositories draw from the repository owner's included compute usage and can be blocked after that usage is consumed without a valid payment method. The actual cause is not visible in the connected job metadata; inspect the run-summary annotations and the repository owner's Actions billing/usage and Actions policy before changing workflow code.


### Billing and public-status diagnosis — 29 December 2026

A fresh GitHub repository API check confirms `somanig/adaptive-learning-platform` is **private** and uses the standard GitHub-hosted `ubuntu-24.04` label. GitHub's official status page currently reports Actions operational and no incident for 29 December 2026. The latest jobs still show `runner_id=0` and zero steps.

This makes the repository owner's Actions included-compute allowance / billing budget the first account-level check. GitHub documents that standard hosted runners for private repositories consume the owner's shared included compute usage; if that allowance is exhausted and there is no valid payment method, usage is blocked. If a payment method exists, a budget configured to stop usage can also block it. This is a **leading hypothesis, not a confirmed root cause**: the connected GitHub interface cannot read the owner's billing dashboard or private Actions usage endpoint.

Owner verification path: GitHub avatar → Settings → Billing & licensing → Usage; inspect Actions compute usage and included allowance. Then open Budgets and alerts and inspect any Actions budget with “stop usage when budget limit is reached”. Separately inspect repository Settings → Actions → General for Actions permissions. The repository's Settings → Actions → Runners page is for registered self-hosted runners; it will not list GitHub's shared hosted `ubuntu-24.04` pool.

No workflow or question data was changed as part of this diagnosis. Do not switch to self-hosted runners on the end-user laptop. Once the billing/permissions cause is resolved, rerun the existing preflight and Cloud CI workflows.

### P1 duplicate-stem repair status — 29 December 2026

The P1 duplicate repair remains blocked pending validation. Once GitHub hosted runners became available after the repository was made public, CI actually ran and exposed a syntax defect in the repair script's P1 dollar-note template. The latest proposed correction is commit `ed4e0c7` on PR #84; its test and dry-run results are not yet verified. Earlier runs failed before completing the preflight, and no question records were written.

The expected 2,787 duplicate records across 861 prompt groups remain a diagnostic target, not a completed repair. Keep the duplicate guard strict. Do not modify question JSON or Firestore until the deterministic template tests, full-corpus dry-run, evaluator/hint field audit and strict all-scope validator all pass.

### 29 December 2026 — P1 duplicate repair preflight and P6 canonical gap

P1 duplicate-repair preflight run #63 passed on PR #84 head `dab8015`: all 6 targeted tests passed; read-only dry-run covered 160 files / 12,800 questions, identifying 861 duplicate prompt groups and 2,787 records to repair. The planned result has 12,800 unique normalized prompts and 69 files affected. No question JSON writes occurred. These are planned repairs, not yet applied or published.

Cloud CI run #1284 passed, including the P5–P6 draft validator over 80 files / 6,400 questions with at least 20 questions for each required purpose. This validates the current draft batch structure and purpose counts, not complete curriculum or canonical folder coverage.

P6 remains blocked on data reconciliation: 6,400 legacy questions remain in 80 files across eight topics, while the corresponding eight canonical topic folders are absent. The audit reports `canonical_folders_missing_comparison_incomplete`, zero duplicate legacy IDs, and no safe-to-archive topics. Preserve all legacy files. Next create/reconcile canonical topic folders and compare question IDs, normalized prompts, answers, aliases, options, hints, worked solutions, difficulty and purpose before any archival or publication decision.

### P1 duplicate repair — applied and validated on PR branch

The 2,787-record P1 duplicate repair has been applied on PR #84's branch, with a complete before/after field-level report at `content/reports/p1-duplicate-stem-repair-audit.json`. It covers 861 duplicate groups across nine microtopics and changes 69 P1 question files. P1 now has 12,800 unique normalized prompts across 160 files.

Post-apply gates passed: 6/6 arithmetic repair tests, 5/5 grammar tests, P1 strict validator (12,800 questions), and strict all-scope validator (19,200 questions across 240 files). A grammar pass corrected 163 singular/plural prompt issues in 38 files. The P1 changes are draft content in an unmerged PR; they are not yet in main or published to students.

P6 remains unreconciled: 6,400 legacy questions across 80 files in eight legacy topics; all eight canonical folders are absent. Preserve legacy content; create/reconcile canonical folders and compare IDs, prompts, answers, aliases, options, hints, worked solutions, difficulty and purpose before any archive or publication.

### P6 Standard runtime publication verified — 29 December 2026

The generated public runtime file `server/data/generatedP6QuestionBank.public.json` contains 6,400 P6 Standard questions: eight canonical micro-topics with 800 questions each. Verification found 6,400 unique IDs, 6,400 unique normalized prompts, 6,400 published and active records, zero human-review flags, and zero quarantined records.

The eight legacy source folders remain the generator input. `scripts/generate-p6-question-bank.ts` maps their legacy IDs to canonical `sg-math-p6-*` IDs when generating runtime records. The audit finding that canonical source folders are absent is a non-blocking organisation/migration debt; it does not mean P6 runtime questions are missing or unpublished. Preserve the source folders; no duplicate copies or archive operation is needed for student availability.

### P5 question-bank gap confirmed — 29 December 2026

Correction: the CI validator reported 80 files / 6,400 questions for its P5–P6 scope, but all 80 matched files are P6; there are currently no P5 question-bank JSON files and no P5 public runtime bank.

P5 lesson seeds:
- Standard: 8 lessons and 32 seeds (16 guided, 8 independent, 8 transfer).
- Foundation: 14 lessons and 56 seeds (28 guided, 14 independent, 14 transfer).
- Retention seeds: 0.
- Catalog: 16 official P5 Standard micro-topics plus one textbook-supported extension; 17 P5 Foundation micro-topics.
- Coverage gap: six Standard and three Foundation catalog topics are not represented in the existing lesson batches.

P5 build order: complete missing lesson coverage, then generate 10–20 questions per topic per difficulty level, ensuring guided practice, independent check, transfer and retention coverage. Keep Standard and Foundation question banks separate and store generated records in the question bank, not UI code.


### P6 production readiness scope correction — 29 December 2026

P6 is the current release priority; P5 authoring is paused. The catalog contains 14 official P6 Standard and 9 official P6 Foundation micro-topics. The current runtime has 8 Standard topics × 800 questions = 6,400; six Standard topics and all nine Foundation topics remain unbuilt. The generated bank has 200 questions per topic per purpose across guided practice, independent check, transfer and retention check. The 6,400 public IDs match 6,400 confidential IDs, all prompts are unique, and all generated records pass the current static publication flags. This is not full P6 coverage or a live Firestore deployment.

The P6 generator currently discards the authored per-file `target.internalDifficultyLevel` 1–10 and removes `difficultyLevel` from generated records. The 1–10 calibration must be preserved and verified in the server runtime; it must never be displayed as a numeric learner label (student labels remain Basic / Medium / Expert).

Critical: the repository is public and the tracked confidential evaluator JSON and source question drafts contain answer/evaluator fields. This violates the intended public/confidential separation at the repository boundary even though browser and student HTTP responses are sanitized. Move confidential source/runtime data to private storage and address public Git history before real learner use. Full release gates are in `docs/P6_PRODUCTION_READINESS_AUDIT_2026-12-29.md`.
