# TASK-028 generator module report

## Source files read in full

| Source | Lines | Content reviewed |
|---|---:|---|
| medhora/shared/questionGenerator.ts | 790 | Question types, answer checking, construction checks, all template functions, all three strands, routing and supported-topic list. |
| medhora/tests/generator.test.ts | 133 | Seven original generator behaviour tests and their real assertions. |
| tests/p6QuestionBankGeneratorConfig.test.ts | 75 | Three P6 mapping, visual/strand and source-discovery tests. |
| server/services/questionDraftGenerator.ts | 220 | AI draft contract, provider request, output structure checks, difficulty, options, objective-bound dimensions/misconceptions and review-only result. |

## Prototype inventory

### Strands and templates

The source defines three strands.

| Strand | Template functions and variants |
|---|---|
| Number and Algebra | wholeAddSub; wholeMulDiv; money; fractionsAddLike; fractionOfSet; mixedNumbers; decimalsAddSub; decimalsTimes10; percentageOf; ratioDivide; rateSpeed; algebraSolve; factorsMultiples; decimalsFractionConvert |
| Measurement and Geometry | lengthAdd; perimeterRect; areaRect; areaTriangle; volumeCuboid; anglesStraight; time conversion; geometry2D; geometry3D; parallelPerpendicular; rectangleSquare; lineSymmetry; nets; triangleGeometry; specialQuadrilateral; circleGeometry |
| Statistics | average; dataRepresentation |

The 2D-shape template has repeating-pattern, identify, compose, decompose and grid-copy variants. Triangle and quadrilateral templates branch on objective wording. Circle geometry branches across composite area/perimeter, semicircle/quarter-circle area/perimeter, circumference and area. The statistics representation template chooses picture graph, bar graph, pie chart, line graph or data table according to the topic. The router also branches by topic, sub-strand, level and objective wording.

### Question formats and checks

- Formats: numeric and multiple-choice.
- Difficulty labels: easy, medium and hard.
- Construction: nonblank prompt and answer; between two and four worked steps; answer must pass the same answer checker used for learner responses.
- Numeric answer check: finite numeric values or fractions; fractions require exactly two parts and nonzero denominator; equivalence tolerance is less than 1e-6.
- Multiple-choice answer check: trimmed, case-insensitive exact match.
- Choice construction: correct answer included, duplicate correct distractors removed, maximum four choices, choices shuffled.
- Objective routing: strand, topic, sub-strand, objective-code suffix and objective wording; unsupported combinations return null.
- Source test expectations: all 288 curriculum rows produce ten valid questions; every P6 Standard Algebra objective generates solve-for-x; Statistics graph/table topics generate chart/table reading questions; triangle-area questions are not perimeter questions; fraction/decimal operation routing stays in its sub-strand; decimal multiplication/division yields decimal questions; correct and incorrect answers are classified correctly.

### P6 question-bank configuration options

- Exactly 23 official P6 topics: 14 Standard and 9 Foundation.
- Every official topic maps to an existing curriculum objective/template ID.
- Valid domain strands: Whole Numbers, Fractions & Decimals, Ratio & Percentage, Measurement & Geometry, Data Analysis and Algebra.
- Valid visual types: number_bond, place_value, fraction_strips, bar_model, area_grid, ratio_scaler, percent_grid, angle_dial and algebra_balance.
- Generated objective identity prefixes: p6s_bank_ / P6S-QB- for Standard and p6f_bank_ / P6F-QB- for Foundation.
- Source discovery accepts P6 Standard, legacy and Foundation folders and excludes P5 folders.

### AI draft contract options and checks

The provider-backed source requests one JSON item, no markdown, with original content only, exact objective alignment, no learner personal data and no official-endorsement claim. It uses medium thinking and a 45-second timeout. It distinguishes unavailable provider, invalid output and generation failure.

The output contract includes purpose, difficulty level, interaction type (single_choice, numeric_input or fraction_input), prompt, context label, options, three hints, four hint-ladder levels (L0–L3), evaluator draft (exact_choice, deterministic_numeric or deterministic_fraction), canonical answer, optional accepted equivalents/unit/tolerance/requireSimplified, nine difficulty dimensions, SLP dimensions, solution summary, key takeaway and misconception codes.

Checks ported: provider status and usable response; JSON parse; exactly one item; object shape; matching purpose and blueprint difficulty; supported interaction and evaluator; nonblank prompt/context/canonical answer/solution/key takeaway; exactly three nonblank hints; four nonblank hint levels; nonempty SLP dimensions restricted to the objective; misconception codes restricted to the objective; all nine difficulty dimensions integer 1–4; single-choice has at least two options and exactly one correct option; numeric/fraction interactions have no options; option labels are nonblank; correctness is boolean; option misconception codes are objective-valid. Result remains unpublished and review-required.

## Ported file inventory and line counts

| File | Lines | Responsibility |
|---|---:|---|
| README.md | 37 | Module usage and safety boundary. |
| types.ts | 39 | API candidate, student-safe result and template contracts. |
| ports.ts | 15 | Persistence and flag interfaces. |
| random.ts | 20 | Deterministic seed helpers for the service templates. |
| validation.ts | 38 | Approval, completeness, length, banned-term, computed-answer, numeric-range and seed checks. |
| flags.ts | 35 | In-memory global/objective switches and admin-only writes. |
| sharedFlags.ts | 50 | Persistent global/objective switches; missing records leave the kill switch off. |
| contentAdapter.ts | 42 | Duplicate check, generated-item log, reviewer queue and report flag. |
| service.ts | 61 | Guarded generation, persistence and reporting orchestration. |
| templates/numberAlgebra.ts | 43 | Deterministic P6 service template. |
| templates/measurementGeometry.ts | 35 | Deterministic P6 service template. |
| templates/statistics.ts | 44 | Deterministic P6 service template. |
| legacy/types.ts | 110 | Prototype question types, answer checker, constructor, choice builder and fraction simplification. |
| legacy/random.ts | 21 | Seeded random source replacing ambient Math.random. |
| legacy/numberAlgebra.ts | 266 | All 14 Number and Algebra template functions. |
| legacy/measurementGeometry.ts | 332 | Measurement/Geometry templates and objective-specific variants. |
| legacy/statistics.ts | 47 | Average and data-representation templates. |
| legacy/router.ts | 166 | Prototype-equivalent strand/topic/sub-strand/objective routing and supported topic catalogue. |
| draftValidation.ts | 218 | Port of the question-draft structure, evaluator, difficulty, options and objective-bound validation contract. |
| tests/generator.test.ts | 143 | Initial service-level test suite retained. |
| tests/legacyGenerator.test.ts | 122 | Seven original prototype test cases and assertions, adapted to deterministic generation and Node test runner. |
| tests/p6QuestionBankGeneratorConfig.test.ts | 73 | Three original P6 configuration test cases and assertions. |
| tests/interface.test.ts | 97 | Ten requested generator interface checks. |
| tests/draftValidation.test.ts | 124 | Six draft-contract validation test cases. |
| index.ts | 20 | Public exports for service and legacy modules. |
| REPORT.md | This file | Source inventory, line counts, checks and open items. |

The module files other than this report total 2,198 lines; this report is 115 lines; the complete api/generator module totals 2,313 lines. Root package.json adds 74 lines of test wiring, so the full PR scope totals 2,387 lines including package.json. This is within the requested 2,000–3,000-line range.

## Requested interface checks

| Check | Implementation / test |
|---|---|
| Answer computed across many seeds | interface.test.ts: 450 seed/template combinations. |
| Bad template answer rejected | interface.test.ts: computed-answer mismatch. |
| Range breach rejected | interface.test.ts: computed answer above 1,000,000. |
| Banned word rejected | interface.test.ts: banned prompt term. |
| Duplicate rejected | interface.test.ts: second save rejected. |
| Global switch stops serving | interface.test.ts: generation blocked across two objectives. |
| Objective switch stops only that objective | interface.test.ts: blocked objective and unaffected objective. |
| Non-admin cannot change switch | interface.test.ts: global and objective writes rejected. |
| Report reaches reviewer queue | interface.test.ts: generated record flagged and content remains in_review. |
| Log has no child data or answer | interface.test.ts: privacy fields absent and exact log keys asserted. |

## Verification status

- Source inspection: complete for all four named files.
- Port and test files: committed to the existing TASK-028 branch and PR.
- Line-count target: met by module source, tests and documentation (see file table).
- Local test execution: unavailable in this session; no local pass is claimed.
- CI gate: not yet green/observed on the latest head. The PR remains draft. Do not mark ready until GitHub reports the CI gate green for the exact current head commit.

## Open items

- CI must compile and execute the full test chain; resolve any failures on this branch before marking ready.
- The deterministic legacy router must satisfy the 288-row coverage assertion; any taxonomy mismatch exposed by CI must be corrected against the prototype routing rather than bypassed.
- Review whether the P6 question-bank configuration test can import its source dependencies under the repository's CI TypeScript runner without changing its assertions.
- AI draft validation is ported as a pure contract validator. Provider invocation remains in the existing AI service boundary and is not duplicated in this deterministic generator module.