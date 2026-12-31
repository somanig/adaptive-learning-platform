# Generator module port report

## Prototype sources read in full

- `medhora/shared/questionGenerator.ts` (789 lines): question formats, numeric and choice answer checking, construction guard, all deterministic template ports, topic routing and supported topic catalogue.
- `medhora/tests/generator.test.ts` (approximately 120 lines): seven behavioural assertions over the 288-row curriculum.
- `tests/p6QuestionBankGeneratorConfig.test.ts` (approximately 80 lines): official P6 Standard/Foundation mapping, strand/visual mapping and source-path discovery.
- `server/services/questionDraftGenerator.ts` (approximately 220 lines): generated draft shape, provider request contract, strict structure checks, difficulty-vector checks, option validation, objective-bound misconception/dimension validation and unpublished-review-only result.

## Template and strand inventory

The prototype strands are exactly **Number and Algebra**, **Measurement and Geometry**, and **Statistics**.

| Strand | Template ports |
|---|---|
| Number and Algebra | wholeAddSub; wholeMulDiv; money; fractionsAddLike; fractionOfSet; mixedNumbers; decimalsAddSub; decimalsTimes10; percentageOf; ratioDivide; rateSpeed; algebraSolve; factorsMultiples; decimalsFractionConvert |
| Measurement and Geometry | lengthAdd; perimeterRect; areaRect; areaTriangle; volumeCuboid; anglesStraight; time conversion; geometry2D; geometry3D; parallelPerpendicular; rectangleSquare; lineSymmetry; nets; triangleGeometry; specialQuadrilateral; circleGeometry |
| Statistics | average; dataRepresentation |

## Prototype checks and options

- Question formats: numeric and multiple-choice.
- Difficulty labels: easy, medium and hard.
- Construction checks: nonblank prompt and answer; 2–4 worked steps; answer must pass the same answer checker used for learner responses.
- Numeric answer checker: accepts numeric values and equivalent fractions within 1e-6; rejects invalid or zero-denominator fractions.
- Choice answer checker: case-insensitive trimmed exact match.
- Multiple-choice options: correct answer included, distractors filtered against the answer, at most four options, shuffled.
- Routing: strand, topic, sub-strand, objective code suffix and objective wording control template selection.
- Special routing: algebra solve-for-x; money; fraction and decimal operations; triangle area; angle-sum questions; composite/circle questions; chart/table questions.
- The P6 configuration tests assert 23 official P6 topics (14 Standard, 9 Foundation), objective-template existence, six domain strands, nine visual types, generated objective identity prefixes and source path inclusion/exclusion.
- The draft service validates purpose, difficulty level, interaction type, prompt/context, three hints, four hint-ladder levels, evaluator type and canonical answer, nine 1–4 difficulty dimensions, allowed SLP dimensions, allowed misconception codes, and interaction-specific option shape. It labels output unpublished and review-required.

## Ported files

| File | Responsibility |
|---|---|
| `legacy/types.ts` | Source question types, answer checker, constructor checks, choice builder and fraction simplification. |
| `legacy/random.ts` | Seeded random source replacing prototype global randomness. |
| `legacy/numberAlgebra.ts` | All 14 Number and Algebra templates. |
| `legacy/measurementGeometry.ts` | Measurement/geometry numeric, 2D/3D, symmetry, net, triangle, quadrilateral and circle templates. |
| `legacy/statistics.ts` | Average and graph/table representation templates. |
| `legacy/router.ts` | Strand/topic/sub-strand/objective-aware routing and supported-topic catalogue. |
| `tests/legacyGenerator.test.ts` | Seven original prototype generator assertions, adapted to Node's test runner and deterministic seeds. |
| `tests/p6QuestionBankGeneratorConfig.test.ts` | Three original P6 configuration assertions and their real source imports. |
| `tests/interface.test.ts` | Ten task interface assertions for answer computation, bad answer, range, banned term, duplicates, switches, permissions, reports and privacy. |

## Existing generator module retained

The first implementation remains in place for the API service integration: deterministic P6 strand templates, answer recomputation, range and banned-term checks, duplicate rejection, global/objective switches, admin-only writes, generated-item logging, reviewer queue persistence and report flagging. The switch records are absent by default; absent means the switch is not engaged and generation is available. A stored `false` disables the corresponding scope.

## Validation results

- Source inspection: complete for all four named prototype files.
- Template inventory: 32 distinct template functions/variants recorded across the three strands (including the time and chart/table inline variants).
- Prototype test port: implemented; execution pending CI.
- P6 configuration test port: implemented; execution pending CI.
- Interface checks: implemented; execution pending CI.
- Local execution: not available in this environment; no local pass is claimed.
- CI gate: pending; PR must remain draft until the head commit's CI gate is green.

## Open items

- Verify that every one of the 288 curriculum rows routes successfully under deterministic seeds in CI; routing coverage may reveal taxonomy aliases that need to be added.
- Reconcile the 32 template variants against the full prototype source in review, especially the combined four-operations and objective-specific branches.
- Porting the AI draft service's provider-backed schema-validation contract is not part of the deterministic question-template runtime; it is documented above and remains an integration boundary.
- The source prototype itself uses random generation. This port replaces ambient randomness with a seedable random source so generation is reproducible while retaining the source's question structures and routing intent.
