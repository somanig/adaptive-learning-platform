# Singapore Primary Mathematics: Expanded Topic Taxonomy

## Purpose

This catalogue expands the product's mathematics coverage beyond the current PDF-derived objective list. It combines:
1. Official Singapore MOE Primary Mathematics outcomes (Oct 2025 syllabus).
2. Granular subskills and instructional distinctions corroborated by publicly listed textbook tables of contents.
3. Clearly labelled supplementary/enrichment topics where book coverage extends beyond the official syllabus.

It does not copy textbook questions, exercises, explanations or proprietary answer keys. Publisher material is used as a signal for coverage granularity only.

## Sources consulted

- MOE, *Mathematics Syllabus: Primary One to Six*, updated October 2025: https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf
- Marshall Cavendish Education, *Primary Mathematics Student Book 1A (2022 Edition)* table of contents: https://www.singaporemath.com/products/primary-mathematics-student-book-1a-2022-edition
- Marshall Cavendish Education, *Primary Mathematics Standards Edition Textbook 2A* table of contents: https://www.singaporemath.com/products/primary-mathematics-standards-edition-textbook-2a
- Marshall Cavendish Education, *Primary Mathematics Standards Edition Textbook 4A* table of contents: https://www.singaporemath.com/products/primary-mathematics-standards-edition-textbook-4a
- Marshall Cavendish Education, *Primary Mathematics Standards Edition Textbook 6A* table of contents: https://www.singaporemath.com/products/primary-mathematics-standards-edition-textbook-6a
- OSB Education, *My Pals Are Here! Maths Primary 1* topic listing: https://www.osb-education.com/product/primary/my-pals-are-here-maths-p1-3e

MOE remains the authority for official Singapore syllabus scope. Textbook contents are not themselves official curriculum requirements and may vary by edition, school adoption and year. Foundation and Standard pathways are separately tagged.

## Granularity and identifiers

Each micro-topic has a stable product ID, grade, pathway, strand, sub-strand, parent topic, learning-focus statements, scope classification and MOE reference where applicable. Question records should retain both:
- the stable micro-topic ID for detailed coverage and targeted question selection; and
- the existing objective ID for prerequisite graph, SLP evidence aggregation and official curriculum alignment.

Do not manufacture MOE topic IDs for publisher-only or enrichment topics. Those are explicitly tagged and must not be described as MOE requirements.

## Learner-facing difficulty

Internal question calibration remains 1–10 and is not displayed numerically to students. The application may present three system-selected bands:
- Basic: internal levels 1–3
- Medium: internal levels 4–7
- Expert: internal levels 8–10

These are system-selected delivery bands, not a student self-rating or mastery selector. A learner should not be asked to choose how capable they are. Selection should be driven by the evolving evidence profile, task purpose, prerequisite confidence, recent performance patterns and the need for independent verification. A single response, hint, retry, speed or skipped task must not trigger a stable level judgement.

## Behavioural adaptation requirements

The catalogue supplies finer-grained targets for the adaptive engine. For each micro-topic, the system should:
- identify prerequisites and adjacent concepts;
- select a question that tests a specific concept or process, not merely the parent chapter;
- vary representation, context, interaction type and reasoning demand;
- record objective and micro-topic provenance on every delivery and response;
- update evidence from correctness, working/reasoning where available, misconception-specific patterns, independent versus guided responses, transfer and later retention;
- use uncertainty-aware recommendations and periodically verify strengths with fresh independent items;
- route a learner to prerequisite instruction when evidence repeatedly indicates a specific gap, without turning one mistake into a diagnosis;
- avoid using time-on-task, pauses, hints, retries, skipped items or missing evidence as standalone negative evidence.

The three learner-facing labels are presentation categories only. They are not a global ability score and should not become a permanent student identity.

## Current implementation boundary

This increment adds a curated topic registry and student-facing difficulty-label utility. It does not yet claim that all topic nodes have been converted into fully validated LearningObjective records, nor that 10–20 questions have been generated for each node. Implementation update — 28 December 2026: `microTopicId` is now represented on PracticeItem, PublicQuestionRecord and StudentDeliveredQuestion, preserved by canonical validation and delivery, and accepted by question retrieval filters. Existing question records have been mapped to the taxonomy, with a P5 Standard remaining-fraction/unit-method extension added after review of the legacy question stems. The coverage planner now targets 20 questions in each of four purpose pools at each of ten internal difficulty levels (800 per microtopic). The legacy question set remains a small seed and is not close to completion.