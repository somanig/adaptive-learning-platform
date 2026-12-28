# Question Bank Coverage and Expansion Plan

**Date:** 28 December 2026  
**Status:** Approved target; content expansion not yet completed  
**Scope:** Singapore MOE Primary Mathematics topic catalogue currently represented by `MOE_SYLLABUS_TOPICS` in `src/data/moeSyllabus2025.ts`.

## 1. Minimum content requirement

The product owner has set a minimum of **20 distinct, student-safe questions for every topic at each of the three difficulty bands**:

| Internal band | Student-facing label | Minimum per topic |
|---|---|---:|
| foundational | Basic | 20 |
| standard | Medium | 20 |
| stretch | Expert | 20 |
| **Total** | | **60 per topic** |

The current MOE syllabus catalogue contains **92 topics** (including separate P5/P6 Standard and Foundation topic sets). The resulting minimum is **5,520 questions**, not 10,000:

`92 topics × 3 difficulty bands × 20 questions = 5,520 questions`

This is a minimum eligible bank size, not a target for raw drafts or unreviewed AI output.

## 2. Verified current baseline

The canonical sanitized client catalogue is `src/data/curriculumCatalog.ts`. At this checkpoint it contains **43 question records**, all 43 marked published, active and non-quarantined. They map to 11 distinct official syllabus topic IDs.

| Official topic ID | Current eligible | Foundational | Standard | Stretch |
|---|---:|---:|---:|---:|
| moe25_p1_wn_2 | 4 | 4 | 0 | 0 |
| moe25_p2_frac_1 | 4 | 2 | 2 | 0 |
| moe25_p2_wn_1 | 4 | 3 | 1 | 0 |
| moe25_p3_av_1 | 4 | 0 | 4 | 0 |
| moe25_p3_frac_1 | 4 | 0 | 4 | 0 |
| moe25_p4_geo_1 | 3 | 0 | 3 | 0 |
| moe25_p4_frac_3 | 4 | 0 | 4 | 0 |
| moe25_p5f_frac_4 | 4 | 3 | 1 | 0 |
| moe25_p5s_frac_2 | 4 | 0 | 0 | 4 |
| moe25_p5s_pct_1 | 4 | 0 | 3 | 1 |
| moe25_p6s_alg_1 | 4 | 0 | 0 | 4 |
| **Total** | **43** | **12** | **22** | **9** |

The remaining 81 official topics currently have no mapped eligible questions in this catalogue. The 43-question count is the current catalogue baseline; it is not evidence that the whole syllabus is covered.

## 3. Topic-by-topic production rule

Work through the authoritative `MOE_SYLLABUS_TOPICS` list one topic at a time. For each topic:

1. Confirm the official syllabus outcomes and prerequisites for that topic.
2. Inventory existing records by official topic ID, difficulty band, purpose and publication state. Do not count quarantined, inactive, draft or unmapped records toward the minimum.
3. Create enough genuinely distinct items to reach 20 eligible questions in each difficulty band. Do not pad the bank with number substitutions, cosmetic rewordings or near-duplicate variants.
4. Vary representation, reasoning demand, context, formats and solution pathways while remaining within the relevant grade/pathway scope.
5. Keep guided practice, independent checks, transfer and retention as separate evidence purposes. A suggested balanced design is five questions of each purpose per difficulty band; adapt only when the topic's learning outcomes make a purpose unsuitable, and document the reason.
6. Supply a correct answer, deterministic evaluator where supported, worked solution, safe graduated hints, misconception mapping, difficulty vector, provenance and objective mapping for every item.
7. Run schema, answer/evaluator, hint-leak, duplicate/variant, syllabus-scope, prerequisite and publication-safety validation.
8. Keep new material in draft/review until it passes the editorial review process. Do not auto-publish AI-generated questions.

## 4. Difficulty calibration

Difficulty must be calibrated using the existing nine-axis difficulty vector and reviewed against the actual cognitive demand of the question. Do not classify questions by larger numbers alone.

- **Basic / foundational:** accessible entry tasks that test the core concept with low complexity and appropriate scaffolding.
- **Medium / standard:** grade-appropriate independent application with a suitable mix of representations and reasoning.
- **Expert / stretch:** deeper reasoning, non-routine application or transfer while remaining within the topic's intended curriculum scope.

Internal band names and difficulty metrics remain hidden from students. Difficulty labels must not be interpreted as fixed ability labels.

## 5. Reporting and release gates

A topic is complete only when it has at least 20 unique, active, published, non-quarantined questions in **each** band. Report both raw records and eligible records, with explicit reasons for exclusions. A catalogue count alone does not establish curriculum quality.

The coverage report can be generated with:

`bun run scripts/report-question-bank-topic-coverage.ts`

The report enumerates all official syllabus topics and calculates each band's remaining gap. It is a coverage check, not an editorial approval or learning-efficacy claim.

## 6. Initial execution order

Use the official syllabus order (P1 through P6; Standard/Foundation remain distinct where the syllabus catalogue separates them). Finish and validate one topic before moving to the next. Existing partial topics should be brought up to the minimum rather than ignored; zero-coverage topics must not be hidden by aggregate totals.

**Current state:** target approved; baseline measured; automated gap reporting added. No topic has yet been certified as meeting the new 20-per-band minimum.
