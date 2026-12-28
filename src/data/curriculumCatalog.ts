// AUTO-GENERATED SANITIZED CLIENT CATALOG (Phase 2.1)
// Contains ONLY non-confidential objective metadata and the 43 student-safe published PublicQuestionRecord items.
// Strictly excludes canonicalAnswer, acceptedEquivalents, isCorrect, evaluator rules, L4 hints, and solution summaries.
import type { LearningObjective } from '../types/domain';
import type { PublicQuestionRecord } from '../types/questionBank';

export const PUBLIC_OBJECTIVE_CATALOG: LearningObjective[] = [
  {
    "id": "p1_number_bonds_10",
    "code": "P1-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Whole Numbers 2.1, 2.3, 2.7 (within 20), p. 31). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p1_wn_2",
    "officialSyllabusRef": "P1 Whole Numbers 2.1, 2.3, 2.7 (within 20)",
    "officialPdfPage": 31,
    "contentOrigin": "original_instructional_strategy",
    "scopeNote": "Original ten-frame / number-bond teaching strategy mapped to P1 Addition & Subtraction.",
    "title": "Number Bonds to 10",
    "level": "P1",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Addition & Subtraction Within 10",
    "subtopic": "Part–whole number bonds",
    "knowledgeComponents": [
      "A whole can be partitioned into two parts",
      "Commutative pairs preserve the whole"
    ],
    "skills": [
      "Identify missing addend to 10",
      "Use ten-frame visualization"
    ],
    "observableCompetency": "Find missing parts of 10 in everyday contexts without counting on errors.",
    "slpDimensions": [
      "conceptual_understanding",
      "knowledge_retrieval",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [],
    "summary": "Break 10 into two helpful parts so addition and subtraction become mental habits.",
    "conceptSteps": [
      "A whole number can be split into two parts without changing how many objects there are in total.",
      "Knowing pairs that make 10 (such as 6 and 4, or 7 and 3) helps you add larger numbers later.",
      "Swap the two parts (6 + 4 and 4 + 6) — the whole stays 10."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Slide to split 10 counters into two parts. Watch how the whole stays 10.",
      "defaultA": 6,
      "defaultB": 4,
      "defaultC": 10,
      "labelA": "Part A",
      "labelB": "Part B",
      "unit": "counters"
    },
    "workedExample": {
      "problem": "Mei has 10 stickers. She puts 7 on her blue notebook and the rest on her yellow notebook. How many are on her yellow notebook?",
      "steps": [
        {
          "title": "Identify the whole",
          "expression": "Whole = 10",
          "explanation": "There are 10 stickers altogether."
        },
        {
          "title": "Identify the known part",
          "expression": "Part A = 7",
          "explanation": "7 stickers are already on the blue notebook."
        },
        {
          "title": "Find the missing part",
          "expression": "10 − 7 = 3",
          "explanation": "Count up from 7 to 10: 8, 9, 10. That is 3 stickers."
        }
      ],
      "finalAnswer": "3 stickers"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_nb_g1_v1.0",
      "variantFamilyId": "fam_p1_number_bonds_10_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_nb_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_nb_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_number_bonds_10_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_number_bonds_10_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Ten-Peg Laundry Check",
      "setting": "At home (kitchen or balcony)",
      "steps": "Take 10 clothes pegs or spoons. Hide some under a towel and ask your child how many must be hiding to make 10 altogether."
    },
    "commonMisconceptions": [
      {
        "code": "added_instead_of_part",
        "title": "Adding the known part to the whole",
        "remediation": "Always circle the whole number first and check that each part is smaller than the whole."
      },
      {
        "code": "off_by_one_bond",
        "title": "Off-by-one counting to 10",
        "remediation": "Use two rows of 5 counters so 10 is seen visually without finger miscounts."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p1_add_sub_20",
    "code": "P1-WN-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Whole Numbers 2.1–2.7, p. 31). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p1_wn_2",
    "officialSyllabusRef": "P1 Whole Numbers 2.1–2.7",
    "officialPdfPage": 31,
    "contentOrigin": "original_instructional_strategy",
    "scopeNote": "Original make-10 bridging strategy supporting P1 mental calculation within 20.",
    "title": "Making 10 to Add Within 20",
    "level": "P1",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Addition & Subtraction Within 20",
    "subtopic": "Make-10 bridging strategy",
    "knowledgeComponents": [
      "Decomposition of single digits",
      "Bridging across 10"
    ],
    "skills": [
      "Split the second addend to complete 10",
      "Add remaining ones to 10"
    ],
    "observableCompetency": "Add two single-digit numbers crossing 10 using a make-10 split.",
    "slpDimensions": [
      "procedural_fluency",
      "strategy_selection",
      "knowledge_retrieval"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 2,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p1_number_bonds_10"
    ],
    "summary": "Bridge through 10 to add two single-digit numbers accurately and calmly.",
    "conceptSteps": [
      "When adding 8 + 5, split 5 into 2 and 3 so 8 + 2 makes 10 first.",
      "Then add the remaining part: 10 + 3 = 13.",
      "This strategy reduces counting errors and builds speed naturally."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Adjust the two parts of the second number to see how bridging to 10 works.",
      "defaultA": 8,
      "defaultB": 5,
      "defaultC": 13,
      "labelA": "First number",
      "labelB": "Add on",
      "unit": "cubes"
    },
    "workedExample": {
      "problem": "Find 9 + 6 by making 10 first.",
      "steps": [
        {
          "title": "See what 9 needs",
          "expression": "9 + 1 = 10",
          "explanation": "9 needs just 1 more to reach 10."
        },
        {
          "title": "Split 6 into 1 and 5",
          "expression": "6 = 1 + 5",
          "explanation": "Borrow 1 from 6, leaving 5."
        },
        {
          "title": "Add the rest to 10",
          "expression": "10 + 5 = 15",
          "explanation": "10 and 5 make 15."
        }
      ],
      "finalAnswer": "15"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_add20_g1_v1.0",
      "variantFamilyId": "fam_p1_add_sub_20_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_add20_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_add20_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_add_sub_20_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_add_sub_20_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Fruit Bowl Bridging",
      "setting": "Dinner table",
      "steps": "Group 8 grapes on one plate and 5 on another. Ask your child to move just enough grapes to make a full plate of 10, then read the total."
    },
    "commonMisconceptions": [
      {
        "code": "off_by_one_bridge",
        "title": "Miscounting what remains after making 10",
        "remediation": "Write down the split of the second number explicitly before adding."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p2_place_value_1000",
    "code": "P2-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Whole Numbers 1.2–1.3, p. 33). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p2_wn_1",
    "officialSyllabusRef": "P2 Whole Numbers 1.2–1.3",
    "officialPdfPage": 33,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Hundreds, Tens, and Ones",
    "level": "P2",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Numbers to 1000",
    "subtopic": "Place value & zero placeholder",
    "knowledgeComponents": [
      "Positional weight of hundreds, tens, ones",
      "Zero holds empty place-value columns"
    ],
    "skills": [
      "Write 3-digit numbers from words/disks",
      "Distinguish face value from place value"
    ],
    "observableCompetency": "Represent and interpret 3-digit numbers including zero placeholders.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "knowledge_retrieval"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p1_add_sub_20"
    ],
    "summary": "Read and regroup 3-digit numbers using place value disks.",
    "conceptSteps": [
      "Each digit’s value depends on its place: hundreds, tens, or ones.",
      "In 342, the digit 4 stands for 4 tens (40), not 4.",
      "When there are 0 tens, like in 305, we must still write the 0 to hold the tens place."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Adjust hundreds, tens, and ones disks to see how the expanded form updates live.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 2,
      "labelA": "Hundreds",
      "labelB": "Tens"
    },
    "workedExample": {
      "problem": "What is the value of the digit 5 in 458?",
      "steps": [
        {
          "title": "Place digits in columns",
          "expression": "4 hundreds · 5 tens · 8 ones",
          "explanation": "Line up the place values from right to left."
        },
        {
          "title": "Locate the digit 5",
          "expression": "5 is in the tens place",
          "explanation": "It is the second digit from the right."
        },
        {
          "title": "Convert to value",
          "expression": "5 tens = 50",
          "explanation": "Five groups of ten equal 50."
        }
      ],
      "finalAnswer": "50"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_pv_g1_v1.0",
      "variantFamilyId": "fam_p2_place_value_1000_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_pv_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pv_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_place_value_1000_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_place_value_1000_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "HDB Block Number Read",
      "setting": "Walking around the neighbourhood",
      "steps": "Spot a 3-digit HDB block number like 408. Ask what each digit stands for, especially when a zero appears in the middle."
    },
    "commonMisconceptions": [
      {
        "code": "dropped_zero_placeholder",
        "title": "Dropping the zero placeholder",
        "remediation": "Always draw H | T | O columns before writing the final number."
      },
      {
        "code": "face_vs_place_value",
        "title": "Confusing digit face value and place value",
        "remediation": "Ask \"How many hundreds/tens/ones?\" rather than just \"What digit is that?\""
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p2_fraction_parts",
    "code": "P2-FD-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Fractions 1.1–1.3, p. 33). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p2_frac_1",
    "officialSyllabusRef": "P2 Fractions 1.1–1.3",
    "officialPdfPage": 33,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Equal Parts of a Whole",
    "level": "P2",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Fractions of a Whole",
    "subtopic": "Equal parts & unit fractions",
    "knowledgeComponents": [
      "Equal-sized parts define valid fractions",
      "More equal cuts create smaller individual parts"
    ],
    "skills": [
      "Compare unit fractions visually",
      "Find remaining fraction of a whole"
    ],
    "observableCompetency": "Compare unit fractions and compute remaining fractions from contextual wholes.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p2_place_value_1000"
    ],
    "summary": "See how numerator and denominator describe equal parts of one whole strip.",
    "conceptSteps": [
      "A fraction only describes parts when every piece is the exact same size.",
      "The bottom number (denominator) counts total equal parts in 1 whole.",
      "The top number (numerator) counts how many equal parts are shaded."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Compare two fraction strips. Notice that more equal parts means each individual part is smaller.",
      "defaultA": 2,
      "defaultB": 4,
      "defaultC": 6,
      "labelA": "Shaded parts",
      "labelB": "Denominator A"
    },
    "workedExample": {
      "problem": "A kueh is cut into 8 equal slices. Wei eats 3 slices. What fraction of the kueh is left?",
      "steps": [
        {
          "title": "Whole in eighths",
          "expression": "1 whole = 8/8",
          "explanation": "All 8 equal slices make one whole kueh."
        },
        {
          "title": "Subtract eaten slices",
          "expression": "8 − 3 = 5 slices left",
          "explanation": "Count the remaining unshaded parts."
        },
        {
          "title": "Write as a fraction",
          "expression": "5/8",
          "explanation": "5 remaining slices out of 8 total equal slices."
        }
      ],
      "finalAnswer": "5/8"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_frac_g1_v1.0",
      "variantFamilyId": "fam_p2_fraction_parts_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_frac_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_frac_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_fraction_parts_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_fraction_parts_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Kueh & Sandwich Halves",
      "setting": "Afternoon snack",
      "steps": "Fold a paper napkin or cut bread into halves, quarters, and eighths. Compare why one quarter is bigger than one eighth."
    },
    "commonMisconceptions": [
      {
        "code": "bigger_denom_bigger_frac",
        "title": "Thinking larger denominator means larger fraction",
        "remediation": "Compare two strips of identical length divided into different numbers of equal parts."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p3_equiv_fractions",
    "code": "P3-FD-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Fractions 1.1–1.2, 1.4, p. 35). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p3_frac_1",
    "officialSyllabusRef": "P3 Fractions 1.1–1.2, 1.4",
    "officialPdfPage": 35,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Equivalent Fractions",
    "level": "P3",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Equivalent Fractions",
    "subtopic": "Generating & simplifying equivalent fractions",
    "knowledgeComponents": [
      "Scaling numerator & denominator by the same factor preserves value",
      "Simplest form has GCD 1"
    ],
    "skills": [
      "Generate equivalent fractions",
      "Simplify fractions using common factors"
    ],
    "observableCompetency": "Produce and recognize equivalent fractions using multiplication or division.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p2_fraction_parts"
    ],
    "summary": "Spot fractions that cover the exact same length using multiplication or division.",
    "conceptSteps": [
      "Equivalent fractions look different but take up the exact same amount of one whole.",
      "Multiply BOTH numerator and denominator by the same whole number to keep the value unchanged.",
      "To simplify, divide both top and bottom by a common factor."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Set the top strip to 2/4 and compare against 6ths or 8ths to see exact alignment.",
      "defaultA": 1,
      "defaultB": 2,
      "defaultC": 4,
      "labelA": "Shaded parts",
      "labelB": "Denominator A"
    },
    "workedExample": {
      "problem": "Fill in the missing numerator: 2/3 = ?/9",
      "steps": [
        {
          "title": "Compare denominators",
          "expression": "3 × 3 = 9",
          "explanation": "The denominator was multiplied by 3."
        },
        {
          "title": "Apply the same multiplier",
          "expression": "2 × 3 = 6",
          "explanation": "Multiply the numerator by 3 as well."
        },
        {
          "title": "Verify equality",
          "expression": "2/3 = 6/9",
          "explanation": "Each third was split into 3 smaller equal parts."
        }
      ],
      "finalAnswer": "6"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_eq_g1_v1.0",
      "variantFamilyId": "fam_p3_equiv_fractions_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_eq_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_eq_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_equiv_fractions_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_equiv_fractions_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Measuring Cup Check",
      "setting": "Kitchen counter",
      "steps": "Fill a measuring cup to 1/2. Show that two 1/4-cup scoops reach the exact same line on the jug."
    },
    "commonMisconceptions": [
      {
        "code": "added_constant_to_frac",
        "title": "Adding the same number to top and bottom",
        "remediation": "Test with fraction strips: 1/2 is not equal to 2/3 (+1/+1)."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p3_area_perimeter",
    "code": "P3-MG-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Area and Perimeter 1.1–1.4, p. 36). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p3_av_1",
    "officialSyllabusRef": "P3 Area and Perimeter 1.1–1.4",
    "officialPdfPage": 36,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Area and Perimeter of Rectangles",
    "level": "P3",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Area & Perimeter",
    "subtopic": "Rectangles & squares",
    "knowledgeComponents": [
      "Perimeter is 1D boundary length",
      "Area is 2D unit-square coverage"
    ],
    "skills": [
      "Compute perimeter from length and breadth",
      "Compute area with correct square units"
    ],
    "observableCompetency": "Distinguish and calculate area and perimeter in real-world rectangular contexts.",
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p2_place_value_1000"
    ],
    "summary": "Distinguish the space inside (area) from the boundary around (perimeter).",
    "conceptSteps": [
      "Area measures the number of 1 cm × 1 cm unit squares inside a shape.",
      "Perimeter measures the total length around all four outside edges.",
      "Two rectangles can have the same area but very different perimeters."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Resize length and breadth to compare the shaded inside area against the outer border perimeter.",
      "defaultA": 6,
      "defaultB": 4,
      "labelA": "Length",
      "labelB": "Breadth",
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A rectangular garden patch is 7 m long and 4 m wide. Find its perimeter and area.",
      "steps": [
        {
          "title": "Add all four sides for perimeter",
          "expression": "7 + 4 + 7 + 4 = 22 m",
          "explanation": "Two lengths and two breadths go around the patch."
        },
        {
          "title": "Multiply length by breadth for area",
          "expression": "7 × 4 = 28 m²",
          "explanation": "There are 4 rows of 7 square metres inside."
        }
      ],
      "finalAnswer": "Perimeter = 22 m, Area = 28 m²"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_ap_g1_v1.0",
      "variantFamilyId": "fam_p3_area_perimeter_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_ap_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_ap_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_area_perimeter_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_area_perimeter_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Floor Tile Count",
      "setting": "Living room floor",
      "steps": "Pick a rectangular rug or tiled zone. Count the tiles along one length and one breadth to estimate area, then walk the edges to feel perimeter."
    },
    "commonMisconceptions": [
      {
        "code": "perimeter_vs_area",
        "title": "Swapping area and perimeter formulas",
        "remediation": "Connect perimeter to fencing/frame length (m) and area to carpet/tiles inside (m²)."
      },
      {
        "code": "half_perimeter",
        "title": "Adding only two sides for perimeter",
        "remediation": "Trace all four sides with a finger before calculating."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p4_unlike_fractions",
    "code": "P4-FD-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Fractions 3.1, p. 37). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p4_frac_3",
    "officialSyllabusRef": "P4 Fractions 3.1",
    "officialPdfPage": 37,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Adding & Subtracting Unlike Fractions",
    "level": "P4",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Addition & Subtraction of Unlike Fractions",
    "subtopic": "Related denominators",
    "knowledgeComponents": [
      "Only like-sized parts can be added/subtracted",
      "Denominators never add together"
    ],
    "skills": [
      "Convert to a common denominator",
      "Combine numerators and simplify"
    ],
    "observableCompetency": "Add and subtract unlike fractions accurately using equivalent fractions.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 14,
    "prerequisites": [
      "p3_equiv_fractions"
    ],
    "summary": "Make denominators the same first before adding or subtracting numerators.",
    "conceptSteps": [
      "You can only add pieces that are the exact same size (same denominator).",
      "Convert the fraction(s) to equivalent fractions with a common denominator.",
      "Add or subtract only the numerators, keeping the common denominator."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Align two strips to a shared denominator before combining their shaded parts.",
      "defaultA": 1,
      "defaultB": 2,
      "defaultC": 6,
      "labelA": "Strip A parts",
      "labelB": "Denominator A"
    },
    "workedExample": {
      "problem": "Find 1/3 + 1/6.",
      "steps": [
        {
          "title": "Find a common denominator",
          "expression": "Multiples of 3: 3, 6...",
          "explanation": "6 is a multiple of 3, so convert 1/3 into sixths."
        },
        {
          "title": "Convert 1/3",
          "expression": "1/3 = 2/6",
          "explanation": "Multiply top and bottom by 2."
        },
        {
          "title": "Add the sixths",
          "expression": "2/6 + 1/6 = 3/6 = 1/2",
          "explanation": "Add only the numerators (2 + 1 = 3), then simplify."
        }
      ],
      "finalAnswer": "1/2"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_uf_g1_v1.0",
      "variantFamilyId": "fam_p4_unlike_fractions_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_uf_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_uf_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_unlike_fractions_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_unlike_fractions_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Recipe Fraction Combine",
      "setting": "Kitchen baking or drinks",
      "steps": "Ask how much water is in a jug if you pour 1/2 cup and then 1/4 cup. Notice how 1/2 equals two quarter-cups."
    },
    "commonMisconceptions": [
      {
        "code": "add_denominators",
        "title": "Adding numerators AND denominators",
        "remediation": "Estimate against 1/2 benchmark first to spot impossible answers immediately."
      },
      {
        "code": "forgot_to_scale_num",
        "title": "Changing denominator without scaling numerator",
        "remediation": "Draw paired arrows (×2) on both top and bottom numbers."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p4_angles_turns",
    "code": "P4-MG-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Angles 1.1–1.3 (cf. P3 Angles 1.2), p. 39). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p4_geo_1",
    "officialSyllabusRef": "P4 Angles 1.1–1.3 (cf. P3 Angles 1.2)",
    "officialPdfPage": 39,
    "contentOrigin": "original_instructional_strategy",
    "scopeNote": "Scope drift notice: acute/right/obtuse classification is introduced in P3 (p. 36); P4 Angles (p. 39) focuses on ∠ABC/∠a notation, measuring degrees, and drawing angles.",
    "title": "Angles, Right Angles, and Turns",
    "level": "P4",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Angles & Turns",
    "subtopic": "Acute, right, obtuse & compass turns",
    "knowledgeComponents": [
      "Right angle equals 90° quarter-turn",
      "Straight angle equals 180° half-turn"
    ],
    "skills": [
      "Classify angles against 90° and 180° benchmarks",
      "Convert compass turns to degrees"
    ],
    "observableCompetency": "Identify angle types and determine degree measures of quarter- and half-turns.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p3_area_perimeter"
    ],
    "summary": "Measure acute, right, obtuse, and straight angles using quarter-turns.",
    "conceptSteps": [
      "A full turn measures 360°.",
      "A quarter-turn is a right angle (90°); a half-turn is a straight angle (180°).",
      "Angles less than 90° are acute; angles between 90° and 180° are obtuse."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Rotate the angle arm around the protractor dial to observe acute, right, obtuse, and straight angles.",
      "defaultA": 120,
      "defaultB": 90,
      "labelA": "Angle size",
      "unit": "°"
    },
    "workedExample": {
      "problem": "A fan blade turns 3 right angles clockwise. How many degrees did it turn?",
      "steps": [
        {
          "title": "Recall 1 right angle",
          "expression": "1 right angle = 90°",
          "explanation": "One quarter-turn is 90 degrees."
        },
        {
          "title": "Multiply by 3",
          "expression": "3 × 90° = 270°",
          "explanation": "Three quarter-turns cover 270 degrees."
        }
      ],
      "finalAnswer": "270°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_ang_g1_v1.0",
      "variantFamilyId": "fam_p4_angles_turns_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_ang_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_human_review",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p4_ang_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_angles_turns_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_angles_turns_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Clock Hand Angles",
      "setting": "Living room clock",
      "steps": "Spot 3:00 (90° right angle), 2:00 (acute), and 4:00 (obtuse) on an analogue clock face."
    },
    "commonMisconceptions": [
      {
        "code": "angle_type_swap",
        "title": "Swapping acute and obtuse labels",
        "remediation": "Compare corners directly against the square edge of a notebook (90°)."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p5s_bar_model_fractions",
    "code": "P5S-FD-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Std Fractions 2.1–2.5, p. 41). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p5s_frac_2",
    "officialSyllabusRef": "P5 Std Fractions 2.1–2.5",
    "officialPdfPage": 41,
    "contentOrigin": "original_instructional_strategy",
    "scopeNote": "Original bar-model remainder heuristic mapped to P5 Standard Fractions Four Operations.",
    "title": "Bar Models for Fraction Word Problems",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Fractions & Decimals",
    "topic": "Fraction Word Problems",
    "subtopic": "Remainder bar model (unit method)",
    "knowledgeComponents": [
      "Bar units correspond strictly to named quantities",
      "Remaining fraction equals 1 − used fraction"
    ],
    "skills": [
      "Draw part–whole bar model",
      "Compute 1 unit value then scale to whole"
    ],
    "observableCompetency": "Solve multi-step fraction remainder problems using the unit method.",
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "multi_step_problem_solving",
      "strategy_selection"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 3,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 3,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "estimatedMinutes": 15,
    "prerequisites": [
      "p4_unlike_fractions"
    ],
    "summary": "Translate comparison and remainder word problems into crisp Singapore bar models.",
    "conceptSteps": [
      "Draw equal units first so every fractional share is visually transparent.",
      "Find the value of 1 unit by dividing the known total or difference by its unit count.",
      "Multiply 1 unit by the number of units the question asks for."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Adjust the number of units in Bar A and Bar B and the unit value to explore part–whole and comparison models.",
      "defaultA": 3,
      "defaultB": 5,
      "defaultC": 12,
      "labelA": "Spent / Part A",
      "labelB": "Total / Part B",
      "unit": "SGD"
    },
    "workedExample": {
      "problem": "Aisha spent 2/5 of her pocket money on books and had $18 left. How much did she have at first?",
      "steps": [
        {
          "title": "Represent the whole",
          "expression": "5 units = total",
          "explanation": "Denominator 5 tells us to draw 5 equal units."
        },
        {
          "title": "Mark remaining units",
          "expression": "5 − 2 = 3 units left = $18",
          "explanation": "The $18 represents the 3 unshaded units, NOT all 5 units."
        },
        {
          "title": "Find 1 unit",
          "expression": "1 unit = $18 ÷ 3 = $6",
          "explanation": "Each equal box is worth $6."
        },
        {
          "title": "Find 5 units",
          "expression": "5 × $6 = $30",
          "explanation": "She started with $30."
        }
      ],
      "finalAnswer": "$30"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_bm_g1_v1.0",
      "variantFamilyId": "fam_p5s_bar_model_fractions_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_bm_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_bm_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_bar_model_fractions_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_bar_model_fractions_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Budget Split Bar",
      "setting": "Weekend allowance chat",
      "steps": "Sketch a 5-box bar for a $20 outing budget. Shade 2 boxes for snacks and discuss what 1 box and the remaining 3 boxes are worth."
    },
    "commonMisconceptions": [
      {
        "code": "divided_by_numerator",
        "title": "Dividing the remainder by the used numerator",
        "remediation": "Always write the fraction remaining first (1 − 3/7 = 4/7) before finding 1 unit."
      },
      {
        "code": "stopped_at_used_part",
        "title": "Stopping after finding one part instead of the whole",
        "remediation": "Place a question mark bracket directly over what the prompt asks for."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p5s_ratio_basics",
    "code": "P5S-RP-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Std Ratio 1.1–1.7 (NOT in P5 Std), p. 43). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Ratio",
    "officialTopicId": "moe25_p6s_ratio_1",
    "officialSyllabusRef": "P6 Std Ratio 1.1–1.7 (NOT in P5 Std)",
    "officialPdfPage": 43,
    "contentOrigin": "legacy_demo_needs_remapping",
    "scopeNote": "Placement alert: In the Oct 2025 (2021 cohort) syllabus, Ratio is placed in P6 Standard (p. 43), NOT P5 Standard. Retained here for historical demo continuity; use p6s_ratio_official for P6 Standard.",
    "title": "Ratio Basics & Equivalent Ratios",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Ratio & Percentage",
    "topic": "Ratio",
    "subtopic": "Order, unit scaling & simplification",
    "knowledgeComponents": [
      "Ratio order binds strictly to named groups",
      "Simplest ratio shares GCD 1"
    ],
    "skills": [
      "Match known count to correct ratio term",
      "Simplify ratios completely"
    ],
    "observableCompetency": "Solve proportional ratio problems and simplify ratios to lowest terms.",
    "slpDimensions": [
      "problem_interpretation",
      "procedural_fluency",
      "strategy_selection",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 14,
    "prerequisites": [
      "p5s_bar_model_fractions"
    ],
    "summary": "Compare two quantities in order and scale ratios proportionally.",
    "conceptSteps": [
      "Ratio order matters: apples to oranges (2 : 3) is different from oranges to apples (3 : 2).",
      "Simplify ratios by dividing both terms by their greatest common factor.",
      "Scale both sides by the same multiplier when solving ratio word problems."
    ],
    "visual": {
      "type": "ratio_scaler",
      "caption": "Adjust base ratio A:B and scale factor to observe proportional growth.",
      "defaultA": 2,
      "defaultB": 3,
      "defaultC": 3,
      "labelA": "Group A",
      "labelB": "Group B"
    },
    "workedExample": {
      "problem": "The ratio of blue pens to red pens is 3 : 5. There are 24 blue pens. How many pens are there altogether?",
      "steps": [
        {
          "title": "Map units to known count",
          "expression": "3 units = 24 pens",
          "explanation": "Blue pens correspond to the first number (3)."
        },
        {
          "title": "Find 1 unit",
          "expression": "1 unit = 24 ÷ 3 = 8 pens",
          "explanation": "Divide evenly across the 3 units."
        },
        {
          "title": "Find total units",
          "expression": "3 + 5 = 8 units -> 8 × 8 = 64",
          "explanation": "Add blue and red units before multiplying by 8."
        }
      ],
      "finalAnswer": "64 pens"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_rat_g1_v1.0",
      "variantFamilyId": "fam_p5s_ratio_basics_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_rat_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_legacy_mapping",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5s_rat_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_legacy_mapping",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5s_ratio_basics_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_legacy_mapping",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5s_ratio_basics_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_legacy_mapping",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Bandung Drink Mixer",
      "setting": "Kitchen counter",
      "steps": "Mix syrup and water in a 1 : 4 ratio. If you use 2 tablespoons of syrup, ask how many tablespoons of water keep the same taste."
    },
    "commonMisconceptions": [
      {
        "code": "ratio_order_swap",
        "title": "Swapping ratio order",
        "remediation": "Write letters directly above each number (B : G = 4 : 7)."
      },
      {
        "code": "not_fully_simplified",
        "title": "Leaving a ratio only partially simplified",
        "remediation": "Always ask: \"Can both numbers still be divided by 2, 3, or 5?\""
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p5s_percentage_qty",
    "code": "P5S-RP-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Std Percentage 1.1–1.4, p. 41). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "officialTopicId": "moe25_p5s_pct_1",
    "officialSyllabusRef": "P5 Std Percentage 1.1–1.4",
    "officialPdfPage": 41,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Percentage of a Quantity",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Ratio & Percentage",
    "topic": "Percentage",
    "subtopic": "Benchmark percentages of a quantity",
    "knowledgeComponents": [
      "Per cent means out of every 100",
      "100% represents the whole quantity"
    ],
    "skills": [
      "Convert benchmark % to fractions",
      "Calculate % of whole quantities"
    ],
    "observableCompetency": "Find percentage parts of everyday Singapore dollar and quantity wholes.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 14,
    "prerequisites": [
      "p5s_ratio_basics"
    ],
    "summary": "Connect percentages, fractions out of 100, and real-world savings or discounts.",
    "conceptSteps": [
      "Per cent means \"out of 100\": 25% = 25/100 = 1/4.",
      "To find 20% of $80, find 10% first ($8) and double it ($16), or calculate 20/100 × 80.",
      "100% always represents the original whole."
    ],
    "visual": {
      "type": "percent_grid",
      "caption": "Slide the percentage to see the exact shaded portion of a 100-square grid and its fraction equivalent.",
      "defaultA": 25,
      "defaultB": 80,
      "labelA": "Percentage",
      "labelB": "Whole amount",
      "unit": "SGD"
    },
    "workedExample": {
      "problem": "A backpack costs $80. During a sale, there is a 20% discount. How much is the discount?",
      "steps": [
        {
          "title": "Express 100%",
          "expression": "100% = $80",
          "explanation": "The original price is always 100%."
        },
        {
          "title": "Find 10%",
          "expression": "10% = $80 ÷ 10 = $8",
          "explanation": "Divide by 10 to find a clean mental benchmark."
        },
        {
          "title": "Double for 20%",
          "expression": "20% = 2 × $8 = $16",
          "explanation": "The discount amount is $16."
        }
      ],
      "finalAnswer": "$16 discount"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_pct_g1_v1.0",
      "variantFamilyId": "fam_p5s_percentage_qty_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_pct_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_pct_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_percentage_qty_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_percentage_qty_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Supermarket Sale Estimate",
      "setting": "NTUC or local shop",
      "steps": "Spot a 10% or 20% discount sign and work out 10% mentally first before checking the discounted price tag."
    },
    "commonMisconceptions": [
      {
        "code": "percent_as_raw_value",
        "title": "Treating % as a fixed count regardless of the whole",
        "remediation": "Always ask: \"Out of 100, and how many 100s do we have?\""
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p5f_equiv_frac_ops",
    "code": "P5F-FD-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Fdn Fractions 4.1, p. 45). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p5f_frac_4",
    "officialSyllabusRef": "P5 Fdn Fractions 4.1",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Everyday Fractions (Foundation)",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Fractions (Foundation)",
    "subtopic": "Friendly denominators with visuals",
    "knowledgeComponents": [
      "Match smaller denominator to larger denominator",
      "Scale top and bottom equally"
    ],
    "skills": [
      "Add and subtract halves, quarters, fifths, eighths, tenths"
    ],
    "observableCompetency": "Add and subtract familiar fractions calmly using strip models.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_equiv_fractions"
    ],
    "summary": "Add and subtract familiar fractions with gentle visual strip support.",
    "conceptSteps": [
      "Focus on friendly denominators like 2, 4, 5, 8, and 10.",
      "Convert the smaller denominator so both strips have identical block sizes.",
      "Read your final answer clearly and check whether it is less than or more than 1."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Slide the shaded parts to combine halves, quarters, and eighths visually.",
      "defaultA": 1,
      "defaultB": 2,
      "defaultC": 8,
      "labelA": "Shaded parts",
      "labelB": "Denominator A"
    },
    "workedExample": {
      "problem": "Add 1/2 + 3/8 using fraction strips.",
      "steps": [
        {
          "title": "Change 1/2 into eighths",
          "expression": "1/2 = 4/8",
          "explanation": "Four eighths fill the exact same half-strip."
        },
        {
          "title": "Combine the eighths",
          "expression": "4/8 + 3/8 = 7/8",
          "explanation": "Add 4 and 3 on top; keep 8 on the bottom."
        }
      ],
      "finalAnswer": "7/8"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_ef_g1_v1.0",
      "variantFamilyId": "fam_p5f_equiv_frac_ops_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_equiv_frac_ops__p5f_ef_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_equiv_frac_ops__p5f_ef_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_equiv_frac_ops_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_equiv_frac_ops_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Pizza Slice Halving",
      "setting": "Mealtime",
      "steps": "Cut a tortilla or pancake into 4 quarters, then slice each quarter in half to show visually why 1/4 = 2/8."
    },
    "commonMisconceptions": [
      {
        "code": "add_denominators",
        "title": "Adding bottom numbers directly",
        "remediation": "Always draw a quick rectangle strip split into the larger denominator first."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p5f_perimeter_area_simple",
    "code": "P5F-MG-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Fdn Area and Perimeter 1.1–1.3, p. 47). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p5f_av_1",
    "officialSyllabusRef": "P5 Fdn Area and Perimeter 1.1–1.3",
    "officialPdfPage": 47,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Area & Perimeter of Single Figures (Foundation)",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Area & Perimeter (Foundation)",
    "subtopic": "Distinguishing border from surface",
    "knowledgeComponents": [
      "Border length uses addition (perimeter)",
      "Surface coverage uses multiplication (area)"
    ],
    "skills": [
      "Select perimeter vs area formula",
      "Verify correct units"
    ],
    "observableCompetency": "Tell perimeter apart from area and compute rectangle perimeter cleanly.",
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "strategy_selection"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_area_perimeter"
    ],
    "summary": "Build calm fluency telling perimeter apart from area on everyday shapes.",
    "conceptSteps": [
      "Highlight the outside border in one colour to see perimeter clearly.",
      "Shade the inside squares to see area clearly.",
      "Write the unit beside every answer: cm or m for perimeter, cm² or m² for area."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Explore rectangles and squares to reinforce inside squares vs outer border.",
      "defaultA": 5,
      "defaultB": 3,
      "labelA": "Length",
      "labelB": "Breadth",
      "unit": "m"
    },
    "workedExample": {
      "problem": "A small herb box is 4 m long and 2 m wide. How much wood edging is needed around it?",
      "steps": [
        {
          "title": "Recognise edging = perimeter",
          "expression": "Around the outside",
          "explanation": "Wood edging sits along all four borders."
        },
        {
          "title": "Add all four sides",
          "expression": "4 + 2 + 4 + 2 = 12 m",
          "explanation": "Check two long sides and two short sides."
        }
      ],
      "finalAnswer": "12 m"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_pa_g1_v1.0",
      "variantFamilyId": "fam_p5f_perimeter_area_simple_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_pa_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_pa_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_perimeter_area_simple_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_perimeter_area_simple_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Tablecloth vs Lace Border",
      "setting": "Dining table",
      "steps": "Ask whether lace edging around a table needs perimeter or area, and whether a plastic table cover needs perimeter or area."
    },
    "commonMisconceptions": [
      {
        "code": "perimeter_vs_area",
        "title": "Mixing up perimeter and area",
        "remediation": "Always ask: \"Am I walking around it or painting the inside?\""
      }
    ],
    "initialReviewStatus": "draft",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p6s_algebra_intro",
    "code": "P6S-AL-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Std Algebra 1.1–1.5, p. 43). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Algebra",
    "officialTopicId": "moe25_p6s_alg_1",
    "officialSyllabusRef": "P6 Std Algebra 1.1–1.5",
    "officialPdfPage": 43,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Algebraic Expressions & Balance",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Algebra",
    "topic": "Algebra",
    "subtopic": "Linear expressions & balance equations",
    "knowledgeComponents": [
      "Letters represent unknown numbers",
      "Inverse operations keep balance scales level"
    ],
    "skills": [
      "Solve two-step linear equations",
      "Form algebraic expressions from words"
    ],
    "observableCompetency": "Translate word phrases into expressions and solve balanced equations.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 4,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "estimatedMinutes": 15,
    "prerequisites": [
      "p5s_bar_model_fractions"
    ],
    "summary": "Write simple expressions with an unknown letter and solve by keeping both sides balanced.",
    "conceptSteps": [
      "A letter like y stands for an unknown number, just like a mystery box in a bar model.",
      "To keep an equation balanced, whatever you add or subtract on one side, do to the other.",
      "Substitute your answer back in to check that both sides match."
    ],
    "visual": {
      "type": "algebra_balance",
      "caption": "Adjust the mystery box value y and constant to keep the balance scale level.",
      "defaultA": 4,
      "defaultB": 3,
      "defaultC": 11,
      "labelA": "Mystery value (y)",
      "labelB": "Extra weights"
    },
    "workedExample": {
      "problem": "If 2y + 3 = 11, find the value of y.",
      "steps": [
        {
          "title": "Subtract 3 from both sides",
          "expression": "2y = 11 − 3 = 8",
          "explanation": "Remove the extra 3 units to keep the scale balanced."
        },
        {
          "title": "Divide both sides by 2",
          "expression": "y = 8 ÷ 2 = 4",
          "explanation": "Split 8 evenly between the 2 mystery boxes."
        },
        {
          "title": "Check by substituting",
          "expression": "2(4) + 3 = 11",
          "explanation": "Left side equals right side."
        }
      ],
      "finalAnswer": "y = 4"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_alg_g1_v1.0",
      "variantFamilyId": "fam_p6s_algebra_intro_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_alg_g1",
        "purpose": "guided_practice",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_alg_i1",
        "purpose": "independent_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": true
      },
      {
        "questionId": "p6s_algebra_intro_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_algebra_intro_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "published",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Mystery Packet Balance",
      "setting": "Study table",
      "steps": "Put the same number of coins in two small envelopes plus 3 loose coins. State the total and work backwards together to discover how many are inside one envelope."
    },
    "commonMisconceptions": [
      {
        "code": "added_instead_of_sub",
        "title": "Doing the same operation instead of inverse",
        "remediation": "Connect equations to a two-pan balance scale — removing 4 from one pan requires removing 4 from the other."
      },
      {
        "code": "forgot_to_divide_coeff",
        "title": "Stopping at 3m instead of finding 1m",
        "remediation": "Substitute the final value back into the original equation to verify."
      }
    ],
    "initialReviewStatus": "approved_published",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p6s_frp_connect",
    "code": "P6S-RP-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Std Percentage 1.1–1.2 & Ratio 1.7, p. 43). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "officialTopicId": "moe25_p6s_pct_1",
    "officialSyllabusRef": "P6 Std Percentage 1.1–1.2 & Ratio 1.7",
    "officialPdfPage": 43,
    "contentOrigin": "original_instructional_strategy",
    "scopeNote": "Cross-representation bridge linking P6 Standard Ratio 1.7 and Percentage 1.1–1.2.",
    "title": "Connecting Fractions, Ratio & Percentage",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Ratio & Percentage",
    "topic": "Fractions, Ratio & Percentage",
    "subtopic": "Cross-representation conversion",
    "knowledgeComponents": [
      "Part-to-part ratio differs from part-to-whole percentage",
      "100% equals total ratio parts"
    ],
    "skills": [
      "Convert ratio to percentage",
      "Convert percentage complement to simplified ratio"
    ],
    "observableCompetency": "Switch accurately between ratio, fraction, and percentage forms.",
    "slpDimensions": [
      "representation_skills",
      "transfer_of_learning",
      "multi_step_problem_solving",
      "strategy_selection"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 3,
      "abstraction": 3,
      "representation": 4,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 3,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "estimatedMinutes": 15,
    "prerequisites": [
      "p5s_percentage_qty"
    ],
    "summary": "Switch fluidly between fraction, ratio, and percentage representations of the same problem.",
    "conceptSteps": [
      "A ratio of 2 : 3 means 5 equal parts altogether, so the first part is 2/5 or 40%.",
      "Percentages out of 100 simplify to clean ratios and fractions.",
      "Choose the representation that makes your calculation easiest."
    ],
    "visual": {
      "type": "percent_grid",
      "caption": "See the exact same proportion expressed as a percentage, fraction, and out-of-whole value.",
      "defaultA": 40,
      "defaultB": 150,
      "labelA": "Share %",
      "labelB": "Total quantity",
      "unit": "items"
    },
    "workedExample": {
      "problem": "In a class, 35% of the pupils walk to school and the rest take a bus. What is the ratio of walkers to bus riders?",
      "steps": [
        {
          "title": "Find bus rider %",
          "expression": "100% − 35% = 65%",
          "explanation": "Both groups together make 100%."
        },
        {
          "title": "Write as a ratio",
          "expression": "35 : 65",
          "explanation": "Match order: walkers first, bus riders second."
        },
        {
          "title": "Simplify by 5",
          "expression": "7 : 13",
          "explanation": "Divide both terms by 5."
        }
      ],
      "finalAnswer": "7 : 13"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_frp_g1_v1.0",
      "variantFamilyId": "fam_p6s_frp_connect_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_frp_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_frp_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_frp_connect_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_frp_connect_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Book Shelf Proportions",
      "setting": "Home bookshelf",
      "steps": "Pick 10 books and sort them into two groups (e.g., English vs Mother Tongue). Describe the exact same split as a fraction, ratio, and percentage."
    },
    "commonMisconceptions": [
      {
        "code": "part_to_part_not_whole",
        "title": "Confusing part-to-part with part-to-whole",
        "remediation": "Always write the sum of all ratio units beside the ratio first."
      }
    ],
    "initialReviewStatus": "changes_requested",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p6f_percent_discount",
    "code": "P6F-RP-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Fdn Percentage 1.3–1.4, p. 49). Original/demo instructional content — NOT MOE-approved or educator-validated.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "officialTopicId": "moe25_p6f_pct_1",
    "officialSyllabusRef": "P6 Fdn Percentage 1.3–1.4",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Everyday Discounts & GST Basics (Foundation)",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Ratio & Percentage",
    "topic": "Percentage (Foundation)",
    "subtopic": "Discounts & final sale prices",
    "knowledgeComponents": [
      "Original price equals 100%",
      "Sale price equals original minus discount"
    ],
    "skills": [
      "Find 10% and 20% discounts mentally",
      "Distinguish discount saved from final price paid"
    ],
    "observableCompetency": "Compute final sale prices after simple percentage discounts.",
    "slpDimensions": [
      "problem_interpretation",
      "procedural_fluency",
      "multi_step_problem_solving"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 3,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p5f_equiv_frac_ops"
    ],
    "summary": "Calculate simple 10%, 20%, and 50% discounts step by step in Singapore dollar contexts.",
    "conceptSteps": [
      "Original price is always 100%.",
      "To find the price AFTER a discount, subtract the discount amount from the original price.",
      "Finding 10% by dividing by 10 makes almost any sale price manageable."
    ],
    "visual": {
      "type": "percent_grid",
      "caption": "Adjust the discount percentage and original price to see both the savings and final price.",
      "defaultA": 20,
      "defaultB": 50,
      "labelA": "Discount %",
      "labelB": "Original price",
      "unit": "SGD"
    },
    "workedExample": {
      "problem": "A pair of school shoes costs $40. It is sold at a 10% discount. How much do you pay?",
      "steps": [
        {
          "title": "Find 10% discount",
          "expression": "10% of $40 = $40 ÷ 10 = $4",
          "explanation": "Move the decimal point one place left."
        },
        {
          "title": "Subtract from original price",
          "expression": "$40 − $4 = $36",
          "explanation": "Pay the original price minus the discount."
        }
      ],
      "finalAnswer": "$36"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_pd_g1_v1.0",
      "variantFamilyId": "fam_p6f_percent_discount_guided_1",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_pd_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_pd_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_percent_discount_transfer_1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_percent_discount_retention_1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Receipt Discount Check",
      "setting": "Local mall or grocery trip",
      "steps": "Pick a simple $20 or $50 item on sale. Practise asking two separate questions: \"How much did we save?\" and \"How much do we pay?\""
    },
    "commonMisconceptions": [
      {
        "code": "stopped_at_discount",
        "title": "Reporting discount amount as the final price",
        "remediation": "Always write two lines: Discount = ... and Final Price = Original − Discount."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_seed"
  },
  {
    "id": "p1_money_counting",
    "code": "P1-MO-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P1 Money 1.1 (p. 31). Not MOE-endorsed.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Money",
    "officialTopicId": "moe25_p1_money_1",
    "officialSyllabusRef": "P1 Money 1.1",
    "officialPdfPage": 31,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Counting Coins and Dollars",
    "level": "P1",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Money",
    "subtopic": "Counting cents up to $1 and dollars up to $100",
    "knowledgeComponents": [
      "Coin and note denominations represent fixed values",
      "100 cents equals $1"
    ],
    "skills": [
      "Count coins from largest value to smallest",
      "Combine dollar notes and coins calmly"
    ],
    "observableCompetency": "Count sets of coins up to $1 and dollar notes up to $100 accurately.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 2,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_number_bonds_10"
    ],
    "summary": "Start with the biggest coin or note first, then count on to find the total amount of money.",
    "conceptSteps": [
      "Sort coins or notes so the biggest values sit on the left.",
      "Skip-count carefully by 50s, 20s, 10s, or 5s for coins (up to 100¢ = $1).",
      "Count dollar notes in order ($10, $5, $1) without mixing cents and dollars."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Break $1 (100¢) or $10 notes into smaller everyday coin/note parts.",
      "defaultA": 50,
      "defaultB": 50,
      "defaultC": 100,
      "labelA": "Part A (cents)",
      "labelB": "Part B (cents)",
      "unit": "¢"
    },
    "workedExample": {
      "problem": "Mei has one 50¢ coin, two 20¢ coins, and one 10¢ coin. How many cents does she have?",
      "steps": [
        {
          "title": "Start with largest coin",
          "expression": "50¢",
          "explanation": "Always begin with the biggest value."
        },
        {
          "title": "Add the two 20¢ coins",
          "expression": "50 + 20 + 20 = 90¢",
          "explanation": "Count on by twenties."
        },
        {
          "title": "Add the 10¢ coin",
          "expression": "90 + 10 = 100¢ ($1)",
          "explanation": "100 cents makes 1 dollar."
        }
      ],
      "finalAnswer": "100¢ (or $1)"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_mon_g1_v1.0",
      "variantFamilyId": "fam_p1_money_counting_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_mon_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_mon_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_mon_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_mon_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Coin Sort Snack Shop",
      "setting": "Kitchen table with real coins",
      "steps": "Pick a mix of 50¢, 20¢, and 10¢ coins totalling under $1. Invite your child to sort them biggest-first and count aloud."
    },
    "commonMisconceptions": [
      {
        "code": "counting_coin_count_not_value",
        "title": "Counting number of coins instead of their value",
        "remediation": "Label each coin with its number value before counting on."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p2_money_decimals",
    "code": "P2-MO-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P2 Money 1.1–1.4 (p. 33). Not MOE-endorsed.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Money",
    "officialTopicId": "moe25_p2_money_1",
    "officialSyllabusRef": "P2 Money 1.1–1.4",
    "officialPdfPage": 33,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Dollars, Cents, and Decimal Notation",
    "level": "P2",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Money",
    "subtopic": "Converting between decimal dollars and cents",
    "knowledgeComponents": [
      "The dot separates whole dollars from cents",
      "100 cents = $1.00"
    ],
    "skills": [
      "Convert dollars in decimal form to cents",
      "Write cents using two digits after the decimal point"
    ],
    "observableCompetency": "Convert accurately between decimal dollar notation and cents only.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_money_counting",
      "p2_place_value_1000"
    ],
    "summary": "The decimal point splits dollars on the left from two-digit cents on the right ($3.05 = 305¢).",
    "conceptSteps": [
      "Always keep TWO digits after the dot for cents (5¢ is written .05, not .5).",
      "To change dollars to cents, multiply dollars by 100 and add the cents.",
      "To change cents to dollars, split off the last two digits after the dot."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Treat dollars as hundreds of cents, tens of cents, and ones of cents.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 5,
      "labelA": "Dollars (100¢)",
      "labelB": "Ten-cents",
      "unit": "¢"
    },
    "workedExample": {
      "problem": "Write $3.45 in cents only.",
      "steps": [
        {
          "title": "Change dollars to cents",
          "expression": "$3 = 300¢",
          "explanation": "Each dollar holds 100 cents."
        },
        {
          "title": "Add remaining cents",
          "expression": "300¢ + 45¢ = 345¢",
          "explanation": "Combine cleanly."
        }
      ],
      "finalAnswer": "345¢"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_mon_g1_v1.0",
      "variantFamilyId": "fam_p2_money_decimals_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_mon_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mon_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mon_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mon_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Receipt Price Reader",
      "setting": "Supermarket receipt",
      "steps": "Pick 3 prices like $1.05, $2.40, and $6.80. Ask your child to say each amount in cents only."
    },
    "commonMisconceptions": [
      {
        "code": "drop_zero_cents",
        "title": "Writing $2.05 as 25¢ or $2.50",
        "remediation": "Always place dollars, ten-cents, and one-cent coins in H-T-O columns."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p3_time_duration",
    "code": "P3-ME-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P3 Time 2.1–2.3 (p. 36). Not MOE-endorsed.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p3_meas_2",
    "officialSyllabusRef": "P3 Time 2.1–2.3",
    "officialPdfPage": 36,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Time Duration, Seconds & 24-Hour Clock",
    "level": "P3",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Time",
    "subtopic": "Durations across the hour & 24-hour notation",
    "knowledgeComponents": [
      "1 hour = 60 minutes; 1 minute = 60 seconds",
      "PM hours add 12 for 24-hour clock"
    ],
    "skills": [
      "Bridge to the nearest whole hour to find duration",
      "Convert 12-hour PM times to 24-hour format"
    ],
    "observableCompetency": "Find time duration across an hour and convert afternoon times to 24-hour clock.",
    "slpDimensions": [
      "procedural_fluency",
      "strategy_selection",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p2_place_value_1000"
    ],
    "summary": "Bridge to the next full hour on a timeline to find duration easily, and add 12 hours to afternoon times for the 24-hour clock.",
    "conceptSteps": [
      "When finding duration, jump from start time to the next whole hour first.",
      "Then add the remaining minutes after that hour.",
      "For 24-hour clock: add 12 to PM hours (except 12 pm, which stays 12:00)."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Split 1 hour (60 minutes) into minutes before the hour and minutes left.",
      "defaultA": 40,
      "defaultB": 20,
      "defaultC": 60,
      "labelA": "Passed (min)",
      "labelB": "To next hour (min)",
      "unit": "min"
    },
    "workedExample": {
      "problem": "A bus leaves at 14:20 and arrives at 15:05. How many minutes is the ride?",
      "steps": [
        {
          "title": "Jump to next hour",
          "expression": "14:20 → 15:00 = 40 min",
          "explanation": "60 − 20 = 40 minutes to 15:00."
        },
        {
          "title": "Add remaining minutes",
          "expression": "15:00 → 15:05 = 5 min",
          "explanation": "Five extra minutes."
        },
        {
          "title": "Combine both jumps",
          "expression": "40 + 5 = 45 min",
          "explanation": "Total duration is 45 minutes."
        }
      ],
      "finalAnswer": "45 minutes"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_time_g1_v1.0",
      "variantFamilyId": "fam_p3_time_duration_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_time_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_time_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_time_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_time_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "MRT Timetable Hops",
      "setting": "Transit app or kitchen clock",
      "steps": "Pick a start and end time across an hour. Ask your child to jump to the next full hour first, then add the leftover minutes."
    },
    "commonMisconceptions": [
      {
        "code": "base100_time_sub",
        "title": "Treating 1 hour as 100 minutes when subtracting times",
        "remediation": "Always draw a timeline jump through the whole hour using 60 minutes."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p4_factors_multiples",
    "code": "P4-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P4 Factors and Multiples 2.1–2.5 (p. 37). Not MOE-endorsed.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p4_wn_2",
    "officialSyllabusRef": "P4 Factors and Multiples 2.1–2.5",
    "officialPdfPage": 37,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Factors, Multiples & Common Matches",
    "level": "P4",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Factors and Multiples",
    "subtopic": "Common factors and common multiples",
    "knowledgeComponents": [
      "Factors divide a number evenly without remainder",
      "Multiples come from skip-counting (times tables)"
    ],
    "skills": [
      "List factor pairs systematically",
      "Find common factors and common multiples of two numbers"
    ],
    "observableCompetency": "Distinguish factors from multiples and find common factors/multiples accurately.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_equiv_fractions"
    ],
    "summary": "Factors fit cleanly inside a number (≤ number); multiples grow outward by multiplying (≥ number).",
    "conceptSteps": [
      "Factor pairs of 12: (1, 12), (2, 6), (3, 4) — check sequentially until pairs repeat.",
      "Common factors appear in BOTH factor lists (used when simplifying fractions!).",
      "Multiples of 4: 4, 8, 12, 16… Common multiples appear in BOTH lists (used for common denominators!)."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Each rectangle of fixed area shows a factor pair (length × breadth = area).",
      "defaultA": 4,
      "defaultB": 3,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Find the greatest common factor of 12 and 18.",
      "steps": [
        {
          "title": "List factors of 12",
          "expression": "1, 2, 3, 4, 6, 12",
          "explanation": "Pairs: 1×12, 2×6, 3×4."
        },
        {
          "title": "List factors of 18",
          "expression": "1, 2, 3, 6, 9, 18",
          "explanation": "Pairs: 1×18, 2×9, 3×6."
        },
        {
          "title": "Pick largest shared",
          "expression": "Common: 1, 2, 3, 6 → Greatest = 6",
          "explanation": "6 divides both 12 and 18 evenly."
        }
      ],
      "finalAnswer": "6"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_fm_g1_v1.0",
      "variantFamilyId": "fam_p4_factors_multiples_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_fm_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fm_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fm_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fm_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Egg Carton Factor Pairs",
      "setting": "Kitchen with 12 or 18 small items",
      "steps": "Arrange 12 grapes into equal rows (1×12, 2×6, 3×4). Each row-and-column pair is a factor pair of 12."
    },
    "commonMisconceptions": [
      {
        "code": "confuse_factor_multiple",
        "title": "Swapping factors with multiples",
        "remediation": "Factors Fit inside (smaller/equal); Multiples Multiply outward (bigger/equal)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p5s_rate_unit",
    "code": "P5S-RT-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P5 Standard Rate 1.1–1.2 (p. 41). Not MOE-endorsed.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Rate",
    "officialTopicId": "moe25_p5s_rate_1",
    "officialSyllabusRef": "P5 Std Rate 1.1–1.2",
    "officialPdfPage": 41,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Rate, Total Amount & Number of Units",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Ratio & Percentage",
    "topic": "Rate",
    "subtopic": "Amount per unit and finding rate, total, or units",
    "knowledgeComponents": [
      "Rate = Total ÷ Number of units",
      "Total = Rate × Number of units"
    ],
    "skills": [
      "Compute unit rate",
      "Find total or units given the other two quantities"
    ],
    "observableCompetency": "Solve everyday rate problems by linking rate, total amount, and number of units.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p4_factors_multiples"
    ],
    "summary": "Rate always tells you how much for ONE unit — once you know the rate for 1, you can scale cleanly.",
    "conceptSteps": [
      "Rate = Total amount ÷ Number of units (e.g., pages per minute).",
      "Total amount = Rate × Number of units.",
      "Number of units = Total amount ÷ Rate."
    ],
    "visual": {
      "type": "ratio_scaler",
      "caption": "Scale a 1-unit rate smoothly to find the total for multiple units.",
      "defaultA": 1,
      "defaultB": 12,
      "defaultC": 5,
      "labelA": "Units",
      "labelB": "Amount per unit",
      "unit": "ℓ"
    },
    "workedExample": {
      "problem": "A tap fills 60 litres in 5 minutes. How much water flows in 8 minutes at the same rate?",
      "steps": [
        {
          "title": "Find unit rate (1 min)",
          "expression": "60 ÷ 5 = 12 ℓ/min",
          "explanation": "Divide total litres by minutes."
        },
        {
          "title": "Scale to 8 minutes",
          "expression": "12 × 8 = 96 ℓ",
          "explanation": "Multiply the 1-min rate by 8."
        }
      ],
      "finalAnswer": "96 ℓ"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_rate_g1_v1.0",
      "variantFamilyId": "fam_p5s_rate_unit_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_rate_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_rate_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_rate_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_rate_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Grocery Unit Price Check",
      "setting": "Supermarket shelf",
      "steps": "Compare a 4-pack and 6-pack of milk or juice. Ask your child to find the price per carton."
    },
    "commonMisconceptions": [
      {
        "code": "invert_rate_division",
        "title": "Dividing time by quantity instead of quantity by time",
        "remediation": "Match units to the question: \"pages per minute\" = pages ÷ minutes."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p5s_area_triangle",
    "code": "P5S-AV-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P5 Standard Area of Triangle 1.1–1.3 (p. 42). Not MOE-endorsed.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p5s_av_1",
    "officialSyllabusRef": "P5 Std Area of Triangle 1.1–1.3",
    "officialPdfPage": 42,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Area of a Triangle (Base & Height)",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Area of Triangle",
    "subtopic": "Perpendicular base-height pairs and ½ × base × height",
    "knowledgeComponents": [
      "Height must meet the base at a right angle (90°)",
      "A triangle fills half its enclosing rectangle"
    ],
    "skills": [
      "Identify perpendicular base and height",
      "Compute area using ½ × base × height with cm²/m² units"
    ],
    "observableCompetency": "Calculate the area of triangles accurately using perpendicular base and height.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_area_perimeter"
    ],
    "summary": "Every triangle is half of a matching rectangle, so its area is ½ × base × perpendicular height.",
    "conceptSteps": [
      "Always pick a height that meets the chosen base at a 90° right angle.",
      "Ignore slanted side lengths when calculating area.",
      "Compute ½ × base × height (or (base × height) ÷ 2)."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Picture the enclosing rectangle (base × height); the triangle is exactly half.",
      "defaultA": 8,
      "defaultB": 5,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A triangle has a base of 10 cm and a perpendicular height of 6 cm. Find its area.",
      "steps": [
        {
          "title": "Multiply base × height",
          "expression": "10 × 6 = 60 cm²",
          "explanation": "Area of enclosing rectangle."
        },
        {
          "title": "Take half",
          "expression": "60 ÷ 2 = 30 cm²",
          "explanation": "Triangle is half of that rectangle."
        }
      ],
      "finalAnswer": "30 cm²"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_tri_g1_v1.0",
      "variantFamilyId": "fam_p5s_area_triangle_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_area_triangle__p5s_tri_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_area_triangle__p5s_tri_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_area_triangle__p5s_tri_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_area_triangle__p5s_tri_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Paper Diagonal Cut",
      "setting": "Desk with rectangular paper & scissors",
      "steps": "Measure a rectangle, compute its area, cut diagonally, and show both triangles overlap perfectly — proving each is half."
    },
    "commonMisconceptions": [
      {
        "code": "forget_half_triangle",
        "title": "Computing base × height without dividing by 2",
        "remediation": "Always draw the dotted enclosing rectangle first so half is visually obvious."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p5f_factors_multiples",
    "code": "P5F-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P5 Foundation Factors and Multiples 3.1–3.5 (p. 45). Not MOE-endorsed.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p5f_wn_3",
    "officialSyllabusRef": "P5 Fdn Factors and Multiples 3.1–3.5",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Factors & Multiples Basics (Foundation)",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Whole Numbers",
    "topic": "Factors and Multiples",
    "subtopic": "Testing factors and finding simple common multiples",
    "knowledgeComponents": [
      "Factors divide cleanly with zero remainder",
      "Multiples follow times tables"
    ],
    "skills": [
      "Check whether a 1-digit number is a factor",
      "Find small common multiples calmly"
    ],
    "observableCompetency": "Identify factors and common multiples using multiplication facts.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "knowledge_retrieval"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p3_equiv_fractions"
    ],
    "summary": "A factor fits inside a number with nothing left over; a multiple grows up through times tables.",
    "conceptSteps": [
      "To test if 6 is a factor of 24, ask: does 24 ÷ 6 leave zero remainder? Yes (4)!",
      "To list multiples of 4, skip-count: 4, 8, 12, 16…"
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Equal rows inside a rectangle show exact factor pairs.",
      "defaultA": 6,
      "defaultB": 4,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Is 4 a factor of 28?",
      "steps": [
        {
          "title": "Divide cleanly",
          "expression": "28 ÷ 4 = 7 R 0",
          "explanation": "There is no remainder."
        },
        {
          "title": "Confirm by multiplying",
          "expression": "4 × 7 = 28",
          "explanation": "So 4 is a factor of 28."
        }
      ],
      "finalAnswer": "Yes, 4 is a factor of 28."
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_fm_g1_v1.0",
      "variantFamilyId": "fam_p5f_factors_multiples_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_fm_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_fm_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5f_fm_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5f_fm_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Pack Matching",
      "setting": "Everyday snack packs",
      "steps": "Spot packs of 4 and packs of 6 at home. Ask how many packs of each give the same total count."
    },
    "commonMisconceptions": [
      {
        "code": "remainder_ignored",
        "title": "Calling a number a factor even with a remainder",
        "remediation": "Always multiply back to confirm the total matches exactly."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p6s_ratio_official",
    "code": "P6S-RA-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P6 Standard Ratio 1.1–1.7 (p. 43). Replaces legacy P5S placement alert. Not MOE-endorsed.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Ratio",
    "officialTopicId": "moe25_p6s_ratio_1",
    "officialSyllabusRef": "P6 Std Ratio 1.1–1.7",
    "officialPdfPage": 43,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Ratio: Equivalent Forms, Dividing & Fraction Links",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Ratio & Percentage",
    "topic": "Ratio",
    "subtopic": "a:b and a:b:c whole numbers, dividing quantities & fraction↔ratio",
    "knowledgeComponents": [
      "Ratios compare whole-number parts in strict order",
      "Ratio a:b equals part fraction a/(a+b)"
    ],
    "skills": [
      "Divide quantities in a given ratio",
      "Find missing equivalent terms",
      "Simplify 2- and 3-term ratios"
    ],
    "observableCompetency": "Solve P6 Standard ratio problems across 2- and 3-term whole-number ratios and fraction links.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "problem_interpretation",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p5s_bar_model_fractions",
      "p4_factors_multiples"
    ],
    "summary": "In the 2021 syllabus (Oct 2025 update), Ratio begins in P6 Standard. Match labels strictly, work through 1 unit, and link ratio parts to total units.",
    "conceptSteps": [
      "Always write word labels directly above each ratio term (e.g., A : B = 4 : 5).",
      "To divide a total, sum all ratio parts to find total units, then find 1 unit.",
      "To convert ratio a:b to a fraction of the whole, place the part over (a + b)."
    ],
    "visual": {
      "type": "ratio_scaler",
      "caption": "Keep every term scaled by the exact same multiplier to preserve equivalence.",
      "defaultA": 4,
      "defaultB": 5,
      "defaultC": 8,
      "labelA": "Amy units",
      "labelB": "Ben units",
      "unit": "SGD"
    },
    "workedExample": {
      "problem": "Red, Blue, and Green marbles are in the ratio 2 : 3 : 5. If there are 80 marbles in total, how many are Blue?",
      "steps": [
        {
          "title": "Sum total units",
          "expression": "2 + 3 + 5 = 10 units",
          "explanation": "All three colours make the whole."
        },
        {
          "title": "Find 1 unit",
          "expression": "80 ÷ 10 = 8 marbles",
          "explanation": "Divide total marbles by total units."
        },
        {
          "title": "Scale to Blue (3 units)",
          "expression": "3 × 8 = 24 marbles",
          "explanation": "Match Blue to the middle term."
        }
      ],
      "finalAnswer": "24 blue marbles"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_rat_g1_v1.0",
      "variantFamilyId": "fam_p6s_ratio_official_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_rat_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_rat_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_rat_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_rat_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Cordial Drink Scaling",
      "setting": "Kitchen",
      "steps": "Mix 1 cup syrup to 4 cups water (1:4). Ask how many cups of syrup and water make 2 batches or what fraction of the drink is syrup (1/5)."
    },
    "commonMisconceptions": [
      {
        "code": "ratio_as_part_whole",
        "title": "Writing ratio a:b directly as fraction a/b instead of a/(a+b)",
        "remediation": "Always draw total boxes (a + b) before forming the fraction of the whole."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p6s_average_data",
    "code": "P6S-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P6 Standard Average 1.1–1.2 (p. 44). Not MOE-endorsed.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Analysis",
    "officialTopicId": "moe25_p6s_stat_1",
    "officialSyllabusRef": "P6 Std Average 1.1–1.2",
    "officialPdfPage": 44,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Average, Total Value & Missing Data",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Data Analysis",
    "topic": "Average of a Set of Data",
    "subtopic": "Linking average, total value, and count of data",
    "knowledgeComponents": [
      "Average = Total value ÷ Number of data",
      "Total value = Average × Number of data"
    ],
    "skills": [
      "Compute average of a set",
      "Find total value or a missing score from the average"
    ],
    "observableCompetency": "Apply the triangle relationship among average, total value, and number of data.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "multi_step_problem_solving"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5s_rate_unit"
    ],
    "summary": "Think of average as levelling stacks so every stack has the exact same height: Average = Total ÷ Count.",
    "conceptSteps": [
      "Find the total sum of all values first.",
      "Divide by the exact number of items (including any zeros!).",
      "Whenever given the average, immediately find Total = Average × Count."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Level out unequal items so every equal unit matches the average.",
      "defaultA": 2,
      "defaultB": 4,
      "defaultC": 4,
      "labelA": "Items",
      "unit": "kg"
    },
    "workedExample": {
      "problem": "Find the average of 70, 80, and 90.",
      "steps": [
        {
          "title": "Find total value",
          "expression": "70 + 80 + 90 = 240",
          "explanation": "Add all three scores."
        },
        {
          "title": "Divide by count (3)",
          "expression": "240 ÷ 3 = 80",
          "explanation": "Level evenly across 3 scores."
        }
      ],
      "finalAnswer": "80"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_avg_g1_v1.0",
      "variantFamilyId": "fam_p6s_average_data_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_avg_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_avg_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_avg_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_avg_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Weekly Pocket Money Average",
      "setting": "Notebook",
      "steps": "Track 4 days of small readings or steps. Sum them and divide by 4 to find the daily average."
    },
    "commonMisconceptions": [
      {
        "code": "wrong_divisor_count",
        "title": "Dividing by wrong number of items or skipping zero values",
        "remediation": "Always count every entry explicitly before dividing."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p6f_average_data",
    "code": "P6F-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original lesson mapped to Oct 2025 MOE Primary Mathematics Syllabus, P6 Foundation Average 1.1–1.2 (p. 50). Not MOE-endorsed.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Analysis",
    "officialTopicId": "moe25_p6f_stat_2",
    "officialSyllabusRef": "P6 Fdn Average 1.1–1.2",
    "officialPdfPage": 50,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Everyday Average (Foundation)",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Data Analysis",
    "topic": "Average of a set of data",
    "subtopic": "Average = total value ÷ number of data",
    "knowledgeComponents": [
      "Sharing the total equally gives the average",
      "Total = Average × number of items"
    ],
    "skills": [
      "Find average of 2–4 small numbers",
      "Find total given average and count"
    ],
    "observableCompetency": "Compute simple averages and total values in everyday contexts.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p5f_factors_multiples"
    ],
    "summary": "Add all items to find the total, then share equally by dividing by the number of items.",
    "conceptSteps": [
      "Total value = add every number in the set.",
      "Average = Total value ÷ how many numbers."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Level beads equally across bowls to see the average.",
      "defaultA": 1,
      "defaultB": 3,
      "defaultC": 6,
      "labelA": "Bowls",
      "unit": "beads"
    },
    "workedExample": {
      "problem": "Zaki read 10, 14, and 12 pages over 3 days. What was his average per day?",
      "steps": [
        {
          "title": "Add total pages",
          "expression": "10 + 14 + 12 = 36",
          "explanation": "All 3 days combined."
        },
        {
          "title": "Divide by 3 days",
          "expression": "36 ÷ 3 = 12 pages",
          "explanation": "Equal daily share."
        }
      ],
      "finalAnswer": "12 pages"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_avg_g1_v1.0",
      "variantFamilyId": "fam_p6f_average_data_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_avg_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_avg_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_avg_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_avg_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Equal Sharing Snack Bowls",
      "setting": "Kitchen",
      "steps": "Put 3, 5, and 7 grapes in 3 bowls. Move grapes until all 3 bowls match — that shared number is the average (5)."
    },
    "commonMisconceptions": [
      {
        "code": "forgetting_divide",
        "title": "Giving the total sum instead of dividing by the count",
        "remediation": "Always complete both steps: 1) Total, 2) Share equally."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "demo_author_syllabus25"
  },
  {
    "id": "p1_numbers_100",
    "code": "P1-WN-100",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Whole Numbers 1.1–1.7, p. 31). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p1_wn_1",
    "officialSyllabusRef": "P1 Whole Numbers 1.1–1.7",
    "officialPdfPage": 31,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Numbers up to 100: Place Value & Order",
    "level": "P1",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Numbers up to 100",
    "subtopic": "Counting, tens and ones, ordering, patterns, and ordinal numbers",
    "knowledgeComponents": [
      "Counting by tens and ones",
      "Tens and ones place value",
      "Comparing and ordering within 100",
      "Ordinal positions up to 10th"
    ],
    "skills": [
      "Represent numbers with tens and ones",
      "Compare two 2-digit numbers",
      "Continue counting patterns"
    ],
    "observableCompetency": "Identify tens and ones, compare 2-digit numbers, extend simple number sequences, and name ordinal positions.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [],
    "summary": "Group objects into tens and ones to read, compare, order, and spot patterns up to 100.",
    "conceptSteps": [
      "A 2-digit number tells how many groups of 10 (tens) and how many single counters (ones) there are.",
      "To compare two 2-digit numbers, check the tens digit first. If tens are equal, compare the ones digit.",
      "Ordinal numbers (1st, 2nd, 3rd … 10th) tell a position in a line rather than a total count."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Adjust the tens and ones sliders to see how 2-digit numbers are built.",
      "defaultA": 0,
      "defaultB": 4,
      "defaultC": 7,
      "unit": "blocks"
    },
    "workedExample": {
      "problem": "Siti has 5 bundles of 10 ice-cream sticks and 8 loose sticks. Which number does she have, and is it greater than 49?",
      "steps": [
        {
          "title": "Count the tens",
          "expression": "5 tens = 50",
          "explanation": "Five bundles of 10 make 50."
        },
        {
          "title": "Add the loose ones",
          "expression": "50 + 8 = 58",
          "explanation": "Eight ones give 58 in total."
        },
        {
          "title": "Compare tens digits",
          "expression": "5 tens > 4 tens",
          "explanation": "Because 5 tens is greater than 4 tens, 58 is greater than 49."
        }
      ],
      "finalAnswer": "58 (greater than 49)"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_n100_g1_v1",
      "variantFamilyId": "fam_p1_numbers_100_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_n100_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_n100_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_n100_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_n100_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_n100_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Toothpick bundles",
      "setting": "Kitchen table",
      "steps": "Use rubber bands to bundle 10 toothpicks or straws at a time, then ask your child to read random piles and compare which pile is larger."
    },
    "commonMisconceptions": [
      {
        "code": "compare_ones_first",
        "title": "Compares ones digit before tens digit",
        "remediation": "Line numbers vertically under T and O headings and compare T first."
      },
      {
        "code": "included_self",
        "title": "Includes the named person in “behind” count",
        "remediation": "Act out the queue with counters and circle the person separately."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p1_mult_div_intro",
    "code": "P1-WN-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Whole Numbers 3.1–3.4, p. 31). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p1_wn_3",
    "officialSyllabusRef": "P1 Whole Numbers 3.1–3.4",
    "officialPdfPage": 31,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Equal Groups: Multiplication & Division",
    "level": "P1",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Multiplication and Division",
    "subtopic": "Equal groups, × symbol, multiplying within 40, dividing within 20",
    "knowledgeComponents": [
      "Equal groups concept",
      "Meaning of × symbol",
      "Multiplying within 40",
      "Sharing and grouping within 20"
    ],
    "skills": [
      "Write repeated addition as ×",
      "Multiply equal groups within 40",
      "Share up to 20 objects equally"
    ],
    "observableCompetency": "Solve equal-group multiplication within 40 and equal-sharing or grouping division within 20.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p1_numbers_100",
      "p1_add_sub_20"
    ],
    "summary": "See multiplication as joining equal groups and division as sharing or grouping equally.",
    "conceptSteps": [
      "When every group has the same number of items, we can use × instead of adding repeatedly: 3 groups of 4 = 3 × 4 = 12.",
      "Sharing equally means giving one item to each plate at a time until all items are used up.",
      "Grouping equally means putting a fixed number into each bag and counting how many bags you fill."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Treat rows as groups and columns as items in each group to see equal groups clearly.",
      "defaultA": 5,
      "defaultB": 3,
      "unit": "tiles"
    },
    "workedExample": {
      "problem": "There are 4 trays. Each tray has 6 buns. How many buns are there in all?",
      "steps": [
        {
          "title": "Spot equal groups",
          "expression": "4 groups of 6",
          "explanation": "Every tray holds the same number of buns (6)."
        },
        {
          "title": "Write as multiplication",
          "expression": "4 × 6",
          "explanation": "4 groups of 6 is written 4 × 6."
        },
        {
          "title": "Skip-count to find total",
          "expression": "6, 12, 18, 24",
          "explanation": "6 + 6 + 6 + 6 = 24 buns."
        }
      ],
      "finalAnswer": "24 buns"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_md_g1_v1",
      "variantFamilyId": "fam_p1_mult_div_intro_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_md_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_md_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_md_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_md_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_md_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Fruit plate sharing",
      "setting": "Snack time",
      "steps": "Give your child 12 grapes and 3 small bowls to share equally, then ask how many grapes sit in each bowl."
    },
    "commonMisconceptions": [
      {
        "code": "add_groups_and_size",
        "title": "Adds group count and group size",
        "remediation": "Draw the groups physically and ask whether total items grew faster than simple addition."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p1_length_cm",
    "code": "P1-ME-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Length 1.1–1.4, p. 32). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p1_meas_1",
    "officialSyllabusRef": "P1 Length 1.1–1.4",
    "officialPdfPage": 32,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Measuring Length in Centimetres (cm)",
    "level": "P1",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Length",
    "subtopic": "Measuring in cm, abbreviation cm, comparing/ordering, drawing line segments",
    "knowledgeComponents": [
      "Zero-mark alignment",
      "Abbreviation cm",
      "Comparing and ordering lengths in cm"
    ],
    "skills": [
      "Read centimetre rulers accurately",
      "Find length from non-zero start",
      "Compare and order cm lengths"
    ],
    "observableCompetency": "Measure, compare, and order lengths in whole centimetres using a ruler correctly.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_numbers_100"
    ],
    "summary": "Line objects up at the 0 cm mark to measure accurately, compare lengths, and order from shortest to longest.",
    "conceptSteps": [
      "Always align one end of the object with the 0 mark on the ruler — not the edge of the ruler plastic.",
      "We write centimetres using the short form cm (for example, 9 cm).",
      "If an object starts at a number other than 0 (say 2 cm) and ends at 7 cm, count the cm jumps between them: 7 − 2 = 5 cm."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Each grid square represents 1 cm. Count the squares along the top edge to read length in cm.",
      "defaultA": 7,
      "defaultB": 2,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A crayon starts at the 3 cm mark and ends at the 11 cm mark on a ruler. How long is the crayon?",
      "steps": [
        {
          "title": "Note the starting mark",
          "expression": "Start = 3 cm",
          "explanation": "It does not start at 0 cm."
        },
        {
          "title": "Note the ending mark",
          "expression": "End = 11 cm",
          "explanation": "The tip stops at 11 cm."
        },
        {
          "title": "Subtract start from end",
          "expression": "11 − 3 = 8 cm",
          "explanation": "There are 8 one-centimetre spaces between 3 and 11."
        }
      ],
      "finalAnswer": "8 cm"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_len_g1_v1",
      "variantFamilyId": "fam_p1_length_cm_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_len_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_len_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_len_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_len_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_len_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Ruler treasure hunt",
      "setting": "Living room",
      "steps": "Find 3 small household items (spoon, eraser, toothbrush), line each up at the 0 cm mark, and order them from shortest to longest."
    },
    "commonMisconceptions": [
      {
        "code": "reads_end_mark_only",
        "title": "Reads end mark ignoring start mark",
        "remediation": "Highlight the start and end marks and physically count the jumps between them."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p1_time_5min",
    "code": "P1-ME-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Time 2.1–2.4, p. 32). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p1_meas_2",
    "officialSyllabusRef": "P1 Time 2.1–2.4",
    "officialPdfPage": 32,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Telling Time to 5 Minutes, am & pm",
    "level": "P1",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Time",
    "subtopic": "Telling time to 5 minutes, am/pm, h/min, 1 h and 30 min duration",
    "knowledgeComponents": [
      "Hour and minute hands",
      "Skip-counting by 5s for minutes",
      "am and pm",
      "1 h and half-hour durations"
    ],
    "skills": [
      "Read analog time to 5 minutes",
      "Choose am or pm accurately",
      "Add 1 hour or 30 minutes"
    ],
    "observableCompetency": "Tell time to 5 minutes using am/pm and state times 1 hour or 30 minutes later.",
    "slpDimensions": [
      "representation_skills",
      "conceptual_understanding",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_numbers_100"
    ],
    "summary": "Read clock hands to the nearest 5 minutes, distinguish am from pm, and find 1 hour or half-hour durations.",
    "conceptSteps": [
      "The short hand shows the hour; the long hand counts minutes in jumps of 5 around the clock (1 → 5 min, 6 → 30 min, 9 → 45 min).",
      "Use am for morning times (midnight to just before noon) and pm for afternoon and evening times (noon to just before midnight).",
      "One full hour is 60 min (written h and min); half an hour is 30 min."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Watch the sweep around the circle — a full turn is 60 minutes (1 h) and a half turn is 30 minutes.",
      "defaultA": 90,
      "defaultB": 1,
      "unit": "°"
    },
    "workedExample": {
      "problem": "Recess starts at 10:00 am and lasts half an hour. What time does recess end?",
      "steps": [
        {
          "title": "Convert half an hour",
          "expression": "Half an hour = 30 min",
          "explanation": "Half of 60 minutes is 30 minutes."
        },
        {
          "title": "Add to start time",
          "expression": "10:00 am + 30 min = 10:30 am",
          "explanation": "The hour stays 10, minutes become 30."
        },
        {
          "title": "Keep am/pm check",
          "expression": "Still morning → am",
          "explanation": "It has not passed 12:00 noon."
        }
      ],
      "finalAnswer": "10:30 am"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_t_g1_v1",
      "variantFamilyId": "fam_p1_time_5min_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_t_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_t_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_t_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_t_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_t_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Clock check-ins",
      "setting": "Daily routine",
      "steps": "At dinner, bedtime, and breakfast, ask your child to read the clock to the nearest 5 minutes and say whether it is am or pm."
    },
    "commonMisconceptions": [
      {
        "code": "added_to_minutes_not_hour",
        "title": "Confuses h and min abbreviations",
        "remediation": "Always read h aloud as “hours” and min as “minutes” before adding."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p1_2d_shapes",
    "code": "P1-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 2D Shapes 1.1–1.4, p. 32). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p1_geo_1",
    "officialSyllabusRef": "P1 2D Shapes 1.1–1.4",
    "officialPdfPage": 32,
    "contentOrigin": "official_syllabus_mapped",
    "title": "2D Shapes: Naming & Combining Figures",
    "level": "P1",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "2D Shapes",
    "subtopic": "Rectangle, square, triangle, circle, half circle, quarter circle",
    "knowledgeComponents": [
      "6 core 2D shapes",
      "Straight vs curved sides",
      "Composing figures from 2D shapes"
    ],
    "skills": [
      "Classify 2D shapes by sides and corners",
      "Combine half/quarter circles into wholes"
    ],
    "observableCompetency": "Name, classify, and compose figures using rectangles, squares, triangles, circles, half circles, and quarter circles.",
    "slpDimensions": [
      "representation_skills",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 7,
    "prerequisites": [],
    "summary": "Identify flat 2D shapes by sides and corners, and see how figures are built from smaller shapes.",
    "conceptSteps": [
      "A square has 4 equal straight sides and 4 corners. A rectangle has 4 straight sides and 4 corners where opposite sides are equal.",
      "A triangle has 3 straight sides and 3 corners. A circle is round with 1 curved side and 0 corners.",
      "Cut a circle into 2 equal pieces to make half circles, or 4 equal pieces to make quarter circles."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Set length equal to breadth to build a square, or make them different to build a rectangle.",
      "defaultA": 4,
      "defaultB": 4,
      "unit": "units"
    },
    "workedExample": {
      "problem": "How many quarter circles are needed to form 1 complete circle?",
      "steps": [
        {
          "title": "Meaning of quarter",
          "expression": "1 quarter = 1 out of 4 equal parts",
          "explanation": "Four equal slices fit into one whole circle."
        },
        {
          "title": "Count slices",
          "expression": "4 quarter circles = 1 circle",
          "explanation": "Putting all 4 corners together at the centre rebuilds the circle."
        }
      ],
      "finalAnswer": "4 quarter circles"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_2d_g1_v1",
      "variantFamilyId": "fam_p1_2d_shapes_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_2d_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_2d_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p1_2d_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_2d_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_2d_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Paper shape collage",
      "setting": "Craft corner",
      "steps": "Cut squares, triangles, and circles from scrap paper, then cut a circle into halves and quarters to build a robot or house."
    },
    "commonMisconceptions": [
      {
        "code": "curved_vs_straight",
        "title": "Calls curved edges straight sides",
        "remediation": "Test edges against a flat ruler — if it bends away, it is curved."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p1_picture_graphs",
    "code": "P1-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P1 Picture Graphs 1.1, p. 32). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Representation and Interpretation",
    "officialTopicId": "moe25_p1_stat_1",
    "officialSyllabusRef": "P1 Picture Graphs 1.1",
    "officialPdfPage": 32,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Reading & Interpreting Picture Graphs",
    "level": "P1",
    "pathway": "Core",
    "strand": "Data Analysis",
    "topic": "Picture Graphs",
    "subtopic": "Reading and comparing data where each picture represents 1 item",
    "knowledgeComponents": [
      "Reading category labels",
      "One-to-one symbol counting",
      "Comparing most/least and differences"
    ],
    "skills": [
      "Count symbols accurately",
      "Find total across categories",
      "Compare two rows by subtraction"
    ],
    "observableCompetency": "Interpret P1 picture graphs to answer total, comparison, and most/least questions.",
    "slpDimensions": [
      "representation_skills",
      "problem_interpretation",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 7,
    "prerequisites": [
      "p1_numbers_100"
    ],
    "summary": "Count symbols in a picture graph to find totals, most/least, and simple differences.",
    "conceptSteps": [
      "In a P1 picture graph, each picture stands for 1 real object.",
      "Check the title and row labels first so you know what each row counts.",
      "To find “how many more”, match symbols one-to-one and count the extra pictures in the longer row."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Compare the shaded units against the whole bar just like comparing rows in a picture graph.",
      "defaultA": 3,
      "defaultB": 7,
      "defaultC": 2,
      "unit": "books"
    },
    "workedExample": {
      "problem": "A sticker graph shows: Stars = 6, Hearts = 4, Smiley faces = 8. How many more Smiley faces than Hearts?",
      "steps": [
        {
          "title": "Read the two rows",
          "expression": "Smiley = 8, Hearts = 4",
          "explanation": "Ignore Stars because the question does not ask about Stars."
        },
        {
          "title": "Find the difference",
          "expression": "8 − 4 = 4",
          "explanation": "There are 4 extra smiley faces."
        }
      ],
      "finalAnswer": "4 more smiley faces"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p1_pg_g1_v1",
      "variantFamilyId": "fam_p1_picture_graphs_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p1_pg_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_pg_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_pg_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_pg_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p1_pg_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Snack tally chart",
      "setting": "Weekend kitchen",
      "steps": "Draw a quick picture graph of grapes, crackers, and apple slices on a plate, and ask your child which has the most and how many more."
    },
    "commonMisconceptions": [
      {
        "code": "most_vs_least",
        "title": "Swaps most and least",
        "remediation": "Underline “most” (tallest row) or “least” (shortest row) before answering."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_add_sub_1000",
    "code": "P2-WN-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Whole Numbers 2.1–2.2, p. 33). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p2_wn_2",
    "officialSyllabusRef": "P2 Whole Numbers 2.1–2.2",
    "officialPdfPage": 33,
    "contentOrigin": "official_syllabus_mapped",
    "title": "3-Digit Addition & Subtraction Algorithms",
    "level": "P2",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Addition and Subtraction",
    "subtopic": "Up to 3-digit algorithms with renaming and mental calculations",
    "knowledgeComponents": [
      "Column alignment (H, T, O)",
      "Renaming in addition",
      "Regrouping in subtraction",
      "Mental ± ones/tens/hundreds"
    ],
    "skills": [
      "Add 3-digit numbers with renaming",
      "Subtract 3-digit numbers with regrouping",
      "Add/subtract hundreds mentally"
    ],
    "observableCompetency": "Compute 3-digit sums and differences accurately using vertical algorithms and mental strategies.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p1_add_sub_20",
      "p2_place_value_1000"
    ],
    "summary": "Add and subtract up to 3-digit numbers with careful place-value renaming and mental shortcuts.",
    "conceptSteps": [
      "Always line up Hundreds, Tens, and Ones columns before adding or subtracting from right to left.",
      "In addition, rename 10 ones as 1 ten (or 10 tens as 1 hundred) and write it neatly above the next column.",
      "In subtraction, if the top digit is smaller than the bottom digit, regroup 1 ten into 10 ones before subtracting."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Model hundreds, tens, and ones so you can see how 1 ten trades for 10 ones.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 5,
      "unit": "blocks"
    },
    "workedExample": {
      "problem": "Find 364 + 158.",
      "steps": [
        {
          "title": "Add ones",
          "expression": "4 + 8 = 12 → write 2, carry 1 ten",
          "explanation": "12 ones = 1 ten 2 ones."
        },
        {
          "title": "Add tens",
          "expression": "6 + 5 + 1 = 12 tens → write 2, carry 1 hundred",
          "explanation": "12 tens = 1 hundred 2 tens."
        },
        {
          "title": "Add hundreds",
          "expression": "3 + 1 + 1 = 5 hundreds",
          "explanation": "Combine to read 522."
        }
      ],
      "finalAnswer": "522"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_as_g1_v1",
      "variantFamilyId": "fam_p2_add_sub_1000_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_as_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_as_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_as_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_as_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_as_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Grocery receipt rounding & sum",
      "setting": "Supermarket",
      "steps": "Pick two prices rounded to whole dollars or cents under 500¢ and check who computes the difference mentally first."
    },
    "commonMisconceptions": [
      {
        "code": "flip_subtraction",
        "title": "Subtracts smaller digit from larger regardless of row",
        "remediation": "Use base-ten blocks to show you cannot take 5 from 2 without trading 1 ten."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_mult_div_tables",
    "code": "P2-WN-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Whole Numbers 3.1–3.5, p. 33). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p2_wn_3",
    "officialSyllabusRef": "P2 Whole Numbers 3.1–3.5",
    "officialPdfPage": 33,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Multiplication Tables of 2, 3, 4, 5 & 10",
    "level": "P2",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Multiplication and Division",
    "subtopic": "Tables of 2, 3, 4, 5, 10, ÷ symbol, inverse fact families",
    "knowledgeComponents": [
      "Tables of 2, 3, 4, 5, 10",
      "Division symbol ÷",
      "Inverse relationship × ↔ ÷"
    ],
    "skills": [
      "Recall multiplication facts",
      "Solve ÷ using matching × fact",
      "Write 4 facts in a family"
    ],
    "observableCompetency": "Multiply and divide fluently within the 2, 3, 4, 5, and 10 multiplication tables.",
    "slpDimensions": [
      "knowledge_retrieval",
      "procedural_fluency",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p1_mult_div_intro"
    ],
    "summary": "Build fluency with the 2, 3, 4, 5, and 10 times tables and link × and ÷ as opposite operations.",
    "conceptSteps": [
      "Multiplication and division belong to the same fact family: if 4 × 5 = 20, then 5 × 4 = 20, 20 ÷ 4 = 5, and 20 ÷ 5 = 4.",
      "To multiply by 4 quickly, double the number and double it again.",
      "Use ÷ to show equal sharing or grouping, and check your answer by multiplying back."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Rows × columns gives the total; total ÷ rows gives columns.",
      "defaultA": 7,
      "defaultB": 4,
      "unit": "squares"
    },
    "workedExample": {
      "problem": "A teacher shares 27 markers equally among 3 tables. Find 27 ÷ 3.",
      "steps": [
        {
          "title": "Flip to multiplication",
          "expression": "3 × ___ = 27",
          "explanation": "Think of the 3 times table."
        },
        {
          "title": "Use known fact",
          "expression": "3 × 9 = 27",
          "explanation": "Nine groups of 3 make 27."
        },
        {
          "title": "Write division result",
          "expression": "27 ÷ 3 = 9",
          "explanation": "Each table gets 9 markers."
        }
      ],
      "finalAnswer": "9 markers"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_mdt_g1_v1",
      "variantFamilyId": "fam_p2_mult_div_tables_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_mdt_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mdt_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mdt_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mdt_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_mdt_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Fact-family triangle cards",
      "setting": "Study desk",
      "steps": "Write 20 at the top of a paper triangle, 4 and 5 at the bottom, cover one corner, and ask your child to state the missing × or ÷ fact."
    },
    "commonMisconceptions": [
      {
        "code": "reversed_dividend",
        "title": "Writes smaller number first in division",
        "remediation": "Always read ÷ as “shared from a total of ___”."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_like_fractions_add_sub",
    "code": "P2-FR-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Fractions 2.1, p. 33). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p2_frac_2",
    "officialSyllabusRef": "P2 Fractions 2.1",
    "officialPdfPage": 33,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Adding & Subtracting Like Fractions",
    "level": "P2",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Addition and Subtraction",
    "subtopic": "Like fractions within one whole, denominators up to 12",
    "knowledgeComponents": [
      "Same-denominator addition",
      "Same-denominator subtraction",
      "Fraction equal to 1 whole"
    ],
    "skills": [
      "Add like fractions within 1",
      "Subtract a fraction from 1 whole",
      "Keep denominator unchanged"
    ],
    "observableCompetency": "Add and subtract like fractions within one whole with denominators up to 12.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p2_fraction_parts"
    ],
    "summary": "Add and subtract fractions with the same denominator while keeping the equal-part size unchanged.",
    "conceptSteps": [
      "Like fractions share the exact same denominator — every slice is the same size.",
      "Add or subtract ONLY the numerators (how many slices). Keep the denominator the same!",
      "A full whole has numerator equal to denominator (e.g. 8/8 = 1 whole)."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "All parts have the same size. Shade extra parts to see why the denominator never adds together.",
      "defaultA": 3,
      "defaultB": 8,
      "defaultC": 8
    },
    "workedExample": {
      "problem": "A pizza is cut into 8 equal slices. Wei eats 2/8 and Nora eats 3/8. What fraction of the pizza is eaten?",
      "steps": [
        {
          "title": "Check denominators",
          "expression": "Both are eighths (/8)",
          "explanation": "The slice size is the same."
        },
        {
          "title": "Add numerators only",
          "expression": "2/8 + 3/8 = 5/8",
          "explanation": "2 slices + 3 slices = 5 slices out of 8."
        }
      ],
      "finalAnswer": "5/8 of the pizza"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_lf_g1_v1",
      "variantFamilyId": "fam_p2_like_fractions_add_sub_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_lf_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lf_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lf_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lf_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lf_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Chocolate bar fraction sum",
      "setting": "Snack time",
      "steps": "Use a segmented chocolate bar (e.g. 8 or 10 squares) and ask your child to state the fraction eaten and fraction left as each person takes a piece."
    },
    "commonMisconceptions": [
      {
        "code": "adds_denominators",
        "title": "Adds both numerators and denominators",
        "remediation": "Show with paper strips that 1/4 + 1/4 makes 2/4 (bigger), never 2/8 (smaller)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_length_mass_vol",
    "code": "P2-ME-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Length, Mass and Volume 1.1–1.3, p. 34). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p2_meas_1",
    "officialSyllabusRef": "P2 Length, Mass and Volume 1.1–1.3",
    "officialPdfPage": 34,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Length (m), Mass (kg/g) & Volume (ℓ)",
    "level": "P2",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Length, Mass and Volume",
    "subtopic": "Units m, kg, g, ℓ and comparing/ordering measures",
    "knowledgeComponents": [
      "Choosing appropriate units m/cm/kg/g/ℓ",
      "Comparing like-unit measures",
      "Simple word problems with units"
    ],
    "skills": [
      "Select sensible metric unit",
      "Order masses/lengths/volumes",
      "Add/subtract identical units"
    ],
    "observableCompetency": "Select appropriate units (m, g, kg, ℓ) and solve comparison problems within the same unit.",
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_length_cm",
      "p2_add_sub_1000"
    ],
    "summary": "Choose the right metric unit (m, cm, kg, g, ℓ) and compare masses, lengths, and liquid volumes.",
    "conceptSteps": [
      "Use metres (m) for long lengths like rooms and trees; use cm for small objects like pencils.",
      "Use kilograms (kg) for heavy items like a school bag; use grams (g) for light items like a biscuit or key.",
      "Use litres (ℓ) to measure how much liquid a jug, pail, or fish tank holds."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Compare equal unit blocks for mass (g/kg) or volume (ℓ) just like a weighing bar model.",
      "defaultA": 4,
      "defaultB": 6,
      "defaultC": 5,
      "unit": "g"
    },
    "workedExample": {
      "problem": "A watermelon weighs 4 kg. A bunch of grapes weighs 1 kg. How much heavier is the watermelon?",
      "steps": [
        {
          "title": "Check both units match",
          "expression": "Both are in kg",
          "explanation": "Same unit allows direct subtraction."
        },
        {
          "title": "Subtract lighter from heavier",
          "expression": "4 kg − 1 kg = 3 kg",
          "explanation": "The watermelon is 3 kg heavier."
        }
      ],
      "finalAnswer": "3 kg"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_lmv_g1_v1",
      "variantFamilyId": "fam_p2_length_mass_vol_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_lmv_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lmv_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lmv_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lmv_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_lmv_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Pantry unit labels",
      "setting": "Kitchen cupboard",
      "steps": "Read labels on cereal boxes (g), rice bags (kg), and milk cartons (ℓ) and sort them into heavy/light or liquid/solid."
    },
    "commonMisconceptions": [
      {
        "code": "wrong_unit_scale",
        "title": "Picks kg/m for tiny objects or g/cm for huge ones",
        "remediation": "Compare everyday anchors: 1 g ≈ paperclip, 1 kg ≈ sugar pack, 1 m ≈ doorway width."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_time_convert",
    "code": "P2-ME-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Time 2.1–2.3, p. 34). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p2_meas_2",
    "officialSyllabusRef": "P2 Time 2.1–2.3",
    "officialPdfPage": 34,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Time to the Minute & Converting h/min",
    "level": "P2",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Time",
    "subtopic": "Telling time to 1 minute, converting h and min ↔ minutes only",
    "knowledgeComponents": [
      "Minute-tick reading",
      "Converting h & min → min",
      "Converting min → h & min"
    ],
    "skills": [
      "Multiply hours by 60",
      "Split minutes into 60s and remainder"
    ],
    "observableCompetency": "Convert accurately between hours/minutes and minutes only in everyday contexts.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_time_5min"
    ],
    "summary": "Tell time to the exact minute and convert cleanly between hours + minutes and minutes only.",
    "conceptSteps": [
      "Between any two big clock numbers there are 5 tiny ticks, each standing for 1 minute.",
      "To convert hours and minutes to minutes only: multiply hours by 60, then add the extra minutes.",
      "To convert minutes to hours and minutes: pull out groups of 60 minutes (each 60 min = 1 h)."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Split total minutes into a block of 60 (1 hour) and leftover minutes.",
      "defaultA": 60,
      "defaultB": 25,
      "defaultC": 85,
      "labelA": "1 hour (60 min)",
      "unit": "min"
    },
    "workedExample": {
      "problem": "Convert 1 h 35 min into minutes.",
      "steps": [
        {
          "title": "Convert hours",
          "expression": "1 h = 60 min",
          "explanation": "One hour contains 60 minutes."
        },
        {
          "title": "Add remaining minutes",
          "expression": "60 + 35 = 95 min",
          "explanation": "Combine to get total minutes."
        }
      ],
      "finalAnswer": "95 min"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_tc_g1_v1",
      "variantFamilyId": "fam_p2_time_convert_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_tc_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_tc_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_tc_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_tc_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_tc_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Car or MRT trip timer",
      "setting": "Commute",
      "steps": "Read a trip duration like 85 min on a transit app and ask your child to say it in hours and minutes."
    },
    "commonMisconceptions": [
      {
        "code": "base_100_time",
        "title": "Uses 100 minutes per hour instead of 60",
        "remediation": "Always draw a 60-minute bond bar before converting hours and minutes."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_2d_patterns",
    "code": "P2-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 2D Shapes 1.1, p. 34). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p2_geo_1",
    "officialSyllabusRef": "P2 2D Shapes 1.1",
    "officialPdfPage": 34,
    "contentOrigin": "official_syllabus_mapped",
    "title": "2D Shape Patterns by Size, Shape & Orientation",
    "level": "P2",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "2D Shapes",
    "subtopic": "Completing patterns by size, shape, colour, or orientation",
    "knowledgeComponents": [
      "Repeating pattern core",
      "4 attributes: size/shape/colour/orientation"
    ],
    "skills": [
      "Identify the repeating unit",
      "Predict the next attribute in sequence"
    ],
    "observableCompetency": "Complete 2D shape patterns changing along one or two attributes.",
    "slpDimensions": [
      "logical_reasoning",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 7,
    "prerequisites": [
      "p1_2d_shapes"
    ],
    "summary": "Find the repeating core unit in a 2D pattern when size, shape, colour, or turn changes.",
    "conceptSteps": [
      "A repeating pattern always has a core unit that repeats over and over again.",
      "Check all 4 attributes: shape, size, colour, and orientation (which way it faces or points).",
      "Spot where the core restarts to predict the next shape cleanly."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Turn the dial by 90° steps to see how orientation changes even when shape and size stay identical.",
      "defaultA": 90,
      "defaultB": 1,
      "unit": "°"
    },
    "workedExample": {
      "problem": "Pattern: Big Circle, Small Square, Big Circle, Small Square, ___. What comes next?",
      "steps": [
        {
          "title": "Find repeating core",
          "expression": "[Big Circle, Small Square]",
          "explanation": "These two items repeat together."
        },
        {
          "title": "Extend the pattern",
          "expression": "Next = Big Circle",
          "explanation": "After Small Square, the core starts again."
        }
      ],
      "finalAnswer": "Big Circle"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_pat_g1_v1",
      "variantFamilyId": "fam_p2_2d_patterns_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_pat_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pat_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pat_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pat_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pat_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Cutlery table pattern",
      "setting": "Dinner table",
      "steps": "Create a spoon/fork orientation pattern (up, right, down, left) and challenge your child to spot the next two turns."
    },
    "commonMisconceptions": [
      {
        "code": "wrong_turn_direction",
        "title": "Confuses clockwise with anti-clockwise",
        "remediation": "Compare turns against an analog wall clock (12 → 3 → 6 → 9)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_3d_shapes",
    "code": "P2-GE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 3D Shapes 2.1, p. 34). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p2_geo_2",
    "officialSyllabusRef": "P2 3D Shapes 2.1",
    "officialPdfPage": 34,
    "contentOrigin": "official_syllabus_mapped",
    "title": "3D Solids: Cube, Cuboid, Cone, Cylinder & Sphere",
    "level": "P2",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "3D Shapes",
    "subtopic": "Identifying, naming, describing, and classifying 5 solids",
    "knowledgeComponents": [
      "5 core 3D solids",
      "Flat faces vs curved surfaces",
      "Rolling vs stacking properties"
    ],
    "skills": [
      "Name 3D solids from descriptions",
      "Count flat faces on common solids"
    ],
    "observableCompetency": "Identify, name, and classify cubes, cuboids, cones, cylinders, and spheres.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "estimatedMinutes": 7,
    "prerequisites": [
      "p1_2d_shapes"
    ],
    "summary": "Classify everyday 3D objects by flat faces and curved surfaces across cubes, cuboids, cones, cylinders, and spheres.",
    "conceptSteps": [
      "A cube has 6 equal flat square faces. A cuboid has 6 flat rectangular (or square) faces.",
      "A cylinder has 2 flat circular faces and 1 curved surface, so it rolls on its side and stacks on its flat ends.",
      "A cone has 1 flat circular face and 1 curved surface. A sphere has 0 flat faces and 1 curved surface."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Imagine one flat face of a cuboid or cube — equal sides make a square face of a cube.",
      "defaultA": 4,
      "defaultB": 4,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Which 3D solid has 2 flat circular faces and 1 curved surface?",
      "steps": [
        {
          "title": "Check for circular faces",
          "expression": "Cylinder (2) vs Cone (1) vs Sphere (0)",
          "explanation": "Cubes and cuboids have no circles."
        },
        {
          "title": "Match count",
          "expression": "2 flat circles → Cylinder",
          "explanation": "Like a tin can or drink bottle."
        }
      ],
      "finalAnswer": "Cylinder"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_3d_g1_v1",
      "variantFamilyId": "fam_p2_3d_shapes_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_3d_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p2_3d_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_3d_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_3d_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_3d_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Grocery box sorting",
      "setting": "Kitchen",
      "steps": "Sort pantry items into 5 groups: cubes (dice/box), cuboids (cereal), cylinders (cans), spheres (orange), and cones (funnel/hat)."
    },
    "commonMisconceptions": [
      {
        "code": "cylinder_vs_cone",
        "title": "Confuses cones and cylinders",
        "remediation": "Put a party hat next to a soup can and count flat circular ends."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p2_picture_graphs_scaled",
    "code": "P2-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P2 Picture Graphs with Scales 1.1, p. 34). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Representation and Interpretation",
    "officialTopicId": "moe25_p2_stat_1",
    "officialSyllabusRef": "P2 Picture Graphs with Scales 1.1",
    "officialPdfPage": 34,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Picture Graphs with Scales (Key ≠ 1)",
    "level": "P2",
    "pathway": "Core",
    "strand": "Data Analysis",
    "topic": "Picture Graphs with Scales",
    "subtopic": "Reading keys where each symbol represents 2, 3, 4, 5, or 10 items",
    "knowledgeComponents": [
      "Reading graph key/scale",
      "Multiplying symbol counts by scale",
      "Scaled difference comparisons"
    ],
    "skills": [
      "Compute row totals from key",
      "Compare scaled rows efficiently"
    ],
    "observableCompetency": "Interpret scaled picture graphs accurately using multiplication and subtraction.",
    "slpDimensions": [
      "representation_skills",
      "problem_interpretation",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_picture_graphs",
      "p2_mult_div_tables"
    ],
    "summary": "Always read the graph key first, then multiply the symbol count by the scale value.",
    "conceptSteps": [
      "A scaled picture graph saves space by letting 1 picture stand for more than 1 item (for example, each ★ = 5 stickers).",
      "Always read the KEY at the bottom before counting! Never assume 1 symbol = 1 item.",
      "To compare two rows quickly, subtract the symbol counts first and multiply the difference by the key value."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Each block stands for the scale value (just like 1 icon in a scaled graph).",
      "defaultA": 4,
      "defaultB": 6,
      "defaultC": 5,
      "unit": "books"
    },
    "workedExample": {
      "problem": "Key: 1 ★ = 5 points. Team A has 4 ★ and Team B has 7 ★. How many more points does Team B have?",
      "steps": [
        {
          "title": "Read symbol difference",
          "expression": "7 − 4 = 3 ★",
          "explanation": "Team B has 3 extra stars."
        },
        {
          "title": "Multiply by key value",
          "expression": "3 × 5 = 15 points",
          "explanation": "Each extra star is worth 5 points."
        }
      ],
      "finalAnswer": "15 more points"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p2_pgs_g1_v1",
      "variantFamilyId": "fam_p2_picture_graphs_scaled_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p2_pgs_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pgs_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pgs_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pgs_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p2_pgs_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Lego tower scale graph",
      "setting": "Play mat",
      "steps": "Agree that 1 Lego brick equals 2 points, build towers for family games, and ask your child to compute total points and lead."
    },
    "commonMisconceptions": [
      {
        "code": "ignored_scale_key",
        "title": "Counts icons as 1 each, ignoring the key",
        "remediation": "Always circle and say the key aloud before reading any row."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_numbers_10000",
    "code": "P3-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Whole Numbers 1.1–1.5, p. 35). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p3_wn_1",
    "officialSyllabusRef": "P3 Whole Numbers 1.1–1.5",
    "officialPdfPage": 35,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Numbers up to 10 000: Place Value & Patterns",
    "level": "P3",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Numbers up to 10 000",
    "subtopic": "Thousands place value, reading/writing, comparing, and sequences",
    "knowledgeComponents": [
      "Thousands place value",
      "Expanded form up to 10 000",
      "Comparing/ordering 4-digit numbers",
      "Number sequences"
    ],
    "skills": [
      "Identify digit value",
      "Compare 4-digit numbers",
      "Find missing term in sequence"
    ],
    "observableCompetency": "Read, write, value, compare, and extend patterns with numbers up to 10 000.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p2_place_value_1000"
    ],
    "summary": "Extend place value to thousands (Th, H, T, O) to read, compare, and continue number patterns up to 10 000.",
    "conceptSteps": [
      "10 hundreds regroup into 1 thousand (1000). A 4-digit number has thousands, hundreds, tens, and ones.",
      "The value of a digit depends on its column: in 4 725, the 7 stands for 700, not 7.",
      "Compare 4-digit numbers from the leftmost column (thousands) to the right."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Explore hundreds, tens, and ones — remember 10 hundreds build 1 thousand.",
      "defaultA": 4,
      "defaultB": 7,
      "defaultC": 2,
      "unit": "blocks"
    },
    "workedExample": {
      "problem": "In the number 6 084, what is the value of the digit 8, and which number is 200 more?",
      "steps": [
        {
          "title": "Locate column",
          "expression": "8 is in the tens place",
          "explanation": "Th=6, H=0, T=8, O=4."
        },
        {
          "title": "State value",
          "expression": "8 tens = 80",
          "explanation": "Zero holds the hundreds place."
        },
        {
          "title": "Add 200",
          "expression": "6 084 + 200 = 6 284",
          "explanation": "Hundreds digit increases from 0 to 2."
        }
      ],
      "finalAnswer": "80; 6 284"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_n10k_g1_v1",
      "variantFamilyId": "fam_p3_numbers_10000_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_n10k_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p3_n10k_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_n10k_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_n10k_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_n10k_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Car plate place values",
      "setting": "Outdoors walk",
      "steps": "Pick a 4-digit number from a unit or signage board and ask for the value of each digit and 100 more/less."
    },
    "commonMisconceptions": [
      {
        "code": "omits_zero_placeholder",
        "title": "Drops zero placeholder (writes 346 for 3 046)",
        "remediation": "Fill a 4-column Th H T O chart before writing the final numeral."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_add_sub_4digit",
    "code": "P3-WN-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Whole Numbers 2.1–2.2, p. 35). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p3_wn_2",
    "officialSyllabusRef": "P3 Whole Numbers 2.1–2.2",
    "officialPdfPage": 35,
    "contentOrigin": "official_syllabus_mapped",
    "title": "4-Digit Addition, Subtraction & Mental 2-Digit Ops",
    "level": "P3",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Addition and Subtraction",
    "subtopic": "Up to 4-digit algorithms and mental ± of two 2-digit numbers",
    "knowledgeComponents": [
      "4-digit vertical algorithms",
      "Regrouping across zero",
      "Mental compensation for 2-digit ±"
    ],
    "skills": [
      "Subtract across zeros accurately",
      "Apply compensate-and-adjust mentally"
    ],
    "observableCompetency": "Compute 4-digit sums/differences and mental two-digit sums/differences.",
    "slpDimensions": [
      "procedural_fluency",
      "strategy_selection",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p2_add_sub_1000",
      "p3_numbers_10000"
    ],
    "summary": "Add and subtract 4-digit numbers reliably across zeros and use mental compensation for two 2-digit numbers.",
    "conceptSteps": [
      "Extend right-to-left column algorithms to thousands (Th, H, T, O).",
      "Subtracting across zeros? Trade 1 thousand → 9 hundreds, 9 tens, 10 ones (or count up from the smaller number).",
      "For mental math like 48 + 29, add 30 and subtract 1: 48 + 30 − 1 = 77."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Draw a comparison bar to see whether to add or subtract when solving word problems.",
      "defaultA": 3,
      "defaultB": 7,
      "defaultC": 20,
      "unit": "tickets"
    },
    "workedExample": {
      "problem": "Find 4 000 − 1 265.",
      "steps": [
        {
          "title": "Trade 4 000 cleanly",
          "expression": "3 999 − 1 264",
          "explanation": "Subtracting 1 from both numbers keeps the exact same difference without messy zeros!"
        },
        {
          "title": "Subtract each column",
          "expression": "3−1=2, 9−2=7, 9−6=3, 9−4=5",
          "explanation": "Zero regrouping needed."
        },
        {
          "title": "Verify by adding back",
          "expression": "2 735 + 1 265 = 4 000",
          "explanation": "Exact match!"
        }
      ],
      "finalAnswer": "2 735"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_as4_g1_v1",
      "variantFamilyId": "fam_p3_add_sub_4digit_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_as4_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_as4_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_as4_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_as4_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_as4_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Friendly tens mental sprint",
      "setting": "Dinner table",
      "steps": "Take turns calling out sums/differences ending in 9 (e.g. 64 + 19, 82 − 29) and explain the shortcut aloud."
    },
    "commonMisconceptions": [
      {
        "code": "over_compensated_wrong_sign",
        "title": "Subtracts 1 instead of adding back when subtracting 39",
        "remediation": "Check with a number line jump left by 40 and step right by 1."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_mult_div_6789",
    "code": "P3-WN-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Whole Numbers 3.1–3.5, p. 35). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p3_wn_3",
    "officialSyllabusRef": "P3 Whole Numbers 3.1–3.5",
    "officialPdfPage": 35,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Tables of 6–9, Remainders & 3-Digit ×/÷ 1-Digit",
    "level": "P3",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Multiplication and Division",
    "subtopic": "Tables of 6, 7, 8, 9; division with remainder; up to 3-digit by 1-digit",
    "knowledgeComponents": [
      "Tables of 6, 7, 8, 9",
      "Remainder < divisor rule",
      "3-digit ×/÷ 1-digit algorithm"
    ],
    "skills": [
      "Compute quotient and remainder",
      "Multiply 3-digit by 1-digit",
      "Interpret remainder in context"
    ],
    "observableCompetency": "Multiply and divide up to 3 digits by 1 digit and interpret remainders in word problems.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p2_mult_div_tables"
    ],
    "summary": "Master tables of 6–9, interpret remainders sensibly, and compute 3-digit × or ÷ 1-digit algorithms.",
    "conceptSteps": [
      "A remainder is what is left over when items cannot be divided equally. It must ALWAYS be smaller than the divisor.",
      "To multiply a 3-digit number by 1 digit, split by place value: 234 × 3 = (200×3) + (30×3) + (4×3).",
      "In story problems about buses, boxes, or boats, check whether a remainder needs 1 EXTRA group or should be left behind."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Break multiplication facts into friendly rows and columns to see 6, 7, 8, and 9 times tables.",
      "defaultA": 8,
      "defaultB": 7,
      "unit": "units"
    },
    "workedExample": {
      "problem": "A van holds 6 passengers. How many vans are needed to carry 26 students?",
      "steps": [
        {
          "title": "Divide total by van capacity",
          "expression": "26 ÷ 6 = 4 R 2",
          "explanation": "4 vans carry 24 students with 2 left over."
        },
        {
          "title": "Interpret remainder",
          "expression": "2 students still need a ride!",
          "explanation": "They cannot be left behind."
        },
        {
          "title": "Round up to next van",
          "expression": "4 + 1 = 5 vans",
          "explanation": "5 vans are needed in total."
        }
      ],
      "finalAnswer": "5 vans"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_md69_g1_v1",
      "variantFamilyId": "fam_p3_mult_div_6789_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_md69_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_md69_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_md69_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_md69_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_md69_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "9-times finger check",
      "setting": "Car ride",
      "steps": "Practise 6, 7, 8, and 9 times tables by relating them to 10× or 5× (e.g. 7×6 = 5×6 + 2×6)."
    },
    "commonMisconceptions": [
      {
        "code": "drops_remainder_when_needed",
        "title": "Drops remainder in “how many containers needed” problems",
        "remediation": "Ask: “What happens to the leftover 2 people or eggs?”"
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_related_fractions_add_sub",
    "code": "P3-FR-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Fractions 2.1, p. 35). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p3_frac_2",
    "officialSyllabusRef": "P3 Fractions 2.1",
    "officialPdfPage": 35,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Adding & Subtracting Two Related Fractions",
    "level": "P3",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Addition and Subtraction",
    "subtopic": "Two related fractions within 1 whole, denominators ≤ 12",
    "knowledgeComponents": [
      "Spotting related denominators",
      "Equivalent renaming",
      "Adding/subtracting within 1 whole"
    ],
    "skills": [
      "Convert smaller denominator to match larger",
      "Add/subtract related fractions",
      "Simplify final result when helpful"
    ],
    "observableCompetency": "Add and subtract two related fractions within one whole with denominators not exceeding 12.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p2_like_fractions_add_sub",
      "p3_equiv_fractions"
    ],
    "summary": "Rename one related fraction into an equivalent fraction so both share the same denominator before adding or subtracting.",
    "conceptSteps": [
      "Related denominators divide evenly into each other (for example, 3 and 6, or 4 and 8, or 5 and 10).",
      "Convert the fraction with the smaller denominator by multiplying top AND bottom by the same number.",
      "Once both denominators match, add or subtract only the numerators."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Align Strip A and Strip B to see how halves/thirds/quarters match exact sixths, eighths, or twelfths.",
      "defaultA": 1,
      "defaultB": 3,
      "defaultC": 6
    },
    "workedExample": {
      "problem": "Find 1/4 + 3/8.",
      "steps": [
        {
          "title": "Rename 1/4 to eighths",
          "expression": "1/4 = (1×2)/(4×2) = 2/8",
          "explanation": "Multiply top and bottom by 2 so both have denominator 8."
        },
        {
          "title": "Add numerators",
          "expression": "2/8 + 3/8 = 5/8",
          "explanation": "Slice sizes now match."
        }
      ],
      "finalAnswer": "5/8"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_rf_g1_v1",
      "variantFamilyId": "fam_p3_related_fractions_add_sub_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_rf_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_rf_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_rf_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p3_rf_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p3_rf_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Measuring cup fractions",
      "setting": "Baking",
      "steps": "Pour 1/4 cup and 1/2 cup of water into a jug and check the level reaches 3/4 cup."
    },
    "commonMisconceptions": [
      {
        "code": "adds_denominators",
        "title": "Adds numerator + numerator and denominator + denominator",
        "remediation": "Always make fraction strips match in piece size before adding."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_money_add_sub",
    "code": "P3-MO-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Money 1.1, p. 35). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Money",
    "officialTopicId": "moe25_p3_money_1",
    "officialSyllabusRef": "P3 Money 1.1",
    "officialPdfPage": 35,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Adding & Subtracting Money in Decimal Notation",
    "level": "P3",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Money",
    "subtopic": "Adding and subtracting dollars and cents in decimal notation",
    "knowledgeComponents": [
      "Decimal point alignment",
      "Dollars & cents regrouping",
      "Change verification"
    ],
    "skills": [
      "Add decimal prices accurately",
      "Subtract to find change from $10/$20/$50"
    ],
    "observableCompetency": "Add and subtract amounts of money written in decimal notation without losing place value.",
    "slpDimensions": [
      "procedural_fluency",
      "self_monitoring",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p2_money_decimals",
      "p3_add_sub_4digit"
    ],
    "summary": "Line up the decimal dot carefully when adding prices or making change in Singapore dollars and cents.",
    "conceptSteps": [
      "Always stack dollars directly under dollars, the dot (.) under the dot, and cents under cents.",
      "Alternative shortcut: convert everything to cents (e.g. $4.50 = 450¢), add or subtract, then place the dot 2 digits from the right.",
      "To check change received, add the item cost + change back to confirm it equals the note you paid."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Making change is a part-whole bond: Price + Change = Amount Paid.",
      "defaultA": 6,
      "defaultB": 4,
      "defaultC": 10,
      "labelA": "Item cost ($)",
      "unit": "dollars"
    },
    "workedExample": {
      "problem": "Kai buys a book for $6.45 and pays with a $10 note. How much change should he get?",
      "steps": [
        {
          "title": "Convert to cents",
          "expression": "$10.00 = 1000¢, $6.45 = 645¢",
          "explanation": "Working in cents keeps decimal dots aligned."
        },
        {
          "title": "Count up to $7.00 then $10.00",
          "expression": "55¢ + $3.00 = $3.55",
          "explanation": "$6.45 + $0.55 = $7.00; $7.00 + $3.00 = $10.00."
        }
      ],
      "finalAnswer": "$3.55"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_mon_g1_v1",
      "variantFamilyId": "fam_p3_money_add_sub_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_mon_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_mon_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_mon_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_mon_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_mon_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Hawker centre cashier check",
      "setting": "Mealtime",
      "steps": "Have your child estimate total order cost and verify exact change from a $10 note mentally."
    },
    "commonMisconceptions": [
      {
        "code": "unaligned_money_dots",
        "title": "Adds $1.5 to $2.05 as $2.20",
        "remediation": "Always write money with two cent digits ($1.50) before lining up dots."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_compound_units",
    "code": "P3-ME-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Length, Mass and Volume 1.1–1.3, p. 36). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p3_meas_1",
    "officialSyllabusRef": "P3 Length, Mass and Volume 1.1–1.3",
    "officialPdfPage": 36,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Compound Units: km/m, m/cm, kg/g & ℓ/ml",
    "level": "P3",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Length, Mass and Volume",
    "subtopic": "Converting compound units using ×/÷ 100 or 1 000",
    "knowledgeComponents": [
      "1 m = 100 cm",
      "1 km = 1 000 m",
      "1 kg = 1 000 g",
      "1 ℓ = 1 000 ml"
    ],
    "skills": [
      "Convert compound units to smaller unit",
      "Convert smaller unit back to compound"
    ],
    "observableCompetency": "Convert accurately between compound metric units and single smaller units.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p2_length_mass_vol"
    ],
    "summary": "Convert smoothly between compound units (km & m, m & cm, kg & g, ℓ & ml) and their smaller units.",
    "conceptSteps": [
      "Remember “centi-” = 100 (1 m = 100 cm).",
      "Remember “kilo-” and “milli-” = 1 000 (1 km = 1 000 m, 1 kg = 1 000 g, 1 ℓ = 1 000 ml).",
      "Watch zeros closely: 2 kg 50 g = 2 050 g (NOT 250 g and NOT 2 500 g!)."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Kilo- and milli- work in groups of 1 000; always fill 3 digits for the smaller unit (e.g. 050 g).",
      "defaultA": 2,
      "defaultB": 0,
      "defaultC": 5,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Convert 3 km 45 m into metres.",
      "steps": [
        {
          "title": "Convert km to m",
          "expression": "3 km = 3 × 1 000 = 3 000 m",
          "explanation": "1 km equals 1 000 m."
        },
        {
          "title": "Add remaining metres",
          "expression": "3 000 + 45 = 3 045 m",
          "explanation": "Keep 0 in the hundreds place!"
        }
      ],
      "finalAnswer": "3 045 m"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_cu_g1_v1",
      "variantFamilyId": "fam_p3_compound_units_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_cu_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_cu_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_cu_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_cu_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_cu_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Water bottle math",
      "setting": "Sports bag",
      "steps": "Look at a 1.5 ℓ or 500 ml bottle and ask how many 250 ml cups fill it."
    },
    "commonMisconceptions": [
      {
        "code": "div_100_instead_1000",
        "title": "Confuses ×100 (m↔cm) with ×1 000 (kg/km/ℓ)",
        "remediation": "Write a 2-row anchor chart separating 100 (cm) from 1 000 (m, g, ml)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_angles_right",
    "code": "P3-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Angles 1.1–1.2, p. 36). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p3_geo_1",
    "officialSyllabusRef": "P3 Angles 1.1–1.2",
    "officialPdfPage": 36,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Angles & Right-Angle Comparisons",
    "level": "P3",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Angles",
    "subtopic": "Concept of angle; right angle, smaller/greater than a right angle",
    "knowledgeComponents": [
      "Concept of angle opening",
      "Right angle corner test",
      "Comparing smaller/greater than right angle"
    ],
    "skills": [
      "Use paper corner to test right angles",
      "Classify angles relative to a right angle"
    ],
    "observableCompetency": "Identify angles in 2D figures and classify them as right, smaller than a right angle, or greater than a right angle.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 7,
    "prerequisites": [
      "p1_2d_shapes"
    ],
    "summary": "Spot angles where two straight lines meet and compare them against the square corner of a right angle.",
    "conceptSteps": [
      "An angle is formed when two straight lines meet at a point (called a vertex). The opening size — NOT the line length — determines the angle size.",
      "A right angle looks like the exact square corner of a sheet of paper or a book (90°).",
      "An angle smaller than a right angle is sharper (acute); an angle greater than a right angle opens wider (obtuse)."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Sweep the angle dial past 90° to compare smaller-than-right, right, and greater-than-right openings.",
      "defaultA": 90,
      "defaultB": 1,
      "unit": "°"
    },
    "workedExample": {
      "problem": "How many right angles are inside a rectangle?",
      "steps": [
        {
          "title": "Check each corner with a paper edge",
          "expression": "4 corners tested",
          "explanation": "Top-left, top-right, bottom-left, bottom-right all fit squarely."
        },
        {
          "title": "Count matches",
          "expression": "4 right angles",
          "explanation": "Every corner of a rectangle or square is a right angle."
        }
      ],
      "finalAnswer": "4 right angles"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_ang_g1_v1",
      "variantFamilyId": "fam_p3_angles_right_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_ang_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_human_review",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p3_ang_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_ang_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_ang_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_ang_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Right-angle corner detective",
      "setting": "Living room",
      "steps": "Fold a scrap paper corner neatly and test 5 objects (window, open book, roof picture, scissors) as right, smaller, or greater."
    },
    "commonMisconceptions": [
      {
        "code": "arm_length_equals_angle",
        "title": "Assumes longer arms mean a larger angle",
        "remediation": "Compare a tiny paper square corner on top of a huge wall corner to show exact match."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_perp_parallel",
    "code": "P3-GE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Perpendicular and Parallel Lines 2.1–2.2, p. 36). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p3_geo_2",
    "officialSyllabusRef": "P3 Perpendicular and Parallel Lines 2.1–2.2",
    "officialPdfPage": 36,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Perpendicular & Parallel Lines",
    "level": "P3",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Perpendicular and Parallel Lines",
    "subtopic": "Identifying and drawing perpendicular (⊥) and parallel (//) lines",
    "knowledgeComponents": [
      "Perpendicular right-angle meeting",
      "Parallel equal-distance rule",
      "Symbols ⊥ and //"
    ],
    "skills": [
      "Test perpendicularity with set-square/corner",
      "Check parallel spacing across grid squares"
    ],
    "observableCompetency": "Identify perpendicular and parallel pairs of lines in figures and grids.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p3_angles_right"
    ],
    "summary": "Spot lines that meet at right angles (perpendicular) and lines that stay the same distance apart forever (parallel).",
    "conceptSteps": [
      "Perpendicular lines (⊥) meet or cross to form a right angle (like the corner of a + sign or the letter T).",
      "Parallel lines (//) always stay the same distance apart and never meet, even if extended forever (like MRT tracks or opposite sides of a ruler).",
      "A slanted line is NOT parallel to a horizontal line — if you extend them, they will eventually cross!"
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Horizontal and vertical grid lines meet perpendicularly (⊥); opposite rows or columns stay parallel (//).",
      "defaultA": 6,
      "defaultB": 4,
      "unit": "units"
    },
    "workedExample": {
      "problem": "In a rectangle ABCD, how many pairs of parallel sides are there?",
      "steps": [
        {
          "title": "Check opposite horizontal sides",
          "expression": "Top // Bottom (1st pair)",
          "explanation": "Same distance apart everywhere."
        },
        {
          "title": "Check opposite vertical sides",
          "expression": "Left // Right (2nd pair)",
          "explanation": "Never meet if extended."
        }
      ],
      "finalAnswer": "2 pairs of parallel sides"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_pp_g1_v1",
      "variantFamilyId": "fam_p3_perp_parallel_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_pp_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_pp_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_pp_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p3_pp_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_pp_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "HDB window grille hunt",
      "setting": "Home",
      "steps": "Spot parallel window bars and perpendicular frame corners in your living room."
    },
    "commonMisconceptions": [
      {
        "code": "confused_perp_parallel",
        "title": "Swaps perpendicular and parallel labels",
        "remediation": "Memory hook: the two l’s in paraLLel never meet; the T in perpendiculaR meets at a right angle."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p3_bar_graphs",
    "code": "P3-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P3 Bar Graphs 1.1–1.2, p. 36). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Representation and Interpretation",
    "officialTopicId": "moe25_p3_stat_1",
    "officialSyllabusRef": "P3 Bar Graphs 1.1–1.2",
    "officialPdfPage": 36,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Bar Graphs with Different Axis Scales",
    "level": "P3",
    "pathway": "Core",
    "strand": "Data Analysis",
    "topic": "Bar Graphs",
    "subtopic": "Reading/interpreting bar graphs with varying axis intervals",
    "knowledgeComponents": [
      "Determining axis interval",
      "Half-interval interpolation",
      "Comparing bar graph totals/differences"
    ],
    "skills": [
      "Compute unlabeled tick values",
      "Read bars accurately across scales"
    ],
    "observableCompetency": "Read and compare data from bar graphs using different axis scales.",
    "slpDimensions": [
      "representation_skills",
      "problem_interpretation",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p2_picture_graphs_scaled"
    ],
    "summary": "Read the scale interval between grid lines on a bar graph accurately — including values halfway between ticks.",
    "conceptSteps": [
      "Before reading any bar, check the step size (interval) along the numbered axis: is each grid line +2, +5, +10, or +20?",
      "If a bar stops exactly halfway between two labelled grid lines (for example, between 20 and 30), its value is halfway (25).",
      "Always read the exact numbers for each bar before adding or comparing."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Treat each unit segment as one axis grid interval (e.g. 5 or 10 units per tick).",
      "defaultA": 4,
      "defaultB": 8,
      "defaultC": 10,
      "unit": "visitors"
    },
    "workedExample": {
      "problem": "A bar graph axis is marked 0, 20, 40, 60 with 1 unlabeled tick halfway between each pair. A bar stops at the tick between 20 and 40. What is its value?",
      "steps": [
        {
          "title": "Find main interval",
          "expression": "40 − 20 = 20",
          "explanation": "Each big gap represents 20."
        },
        {
          "title": "Halve for midpoint",
          "expression": "20 ÷ 2 = 10",
          "explanation": "Each small step is 10."
        },
        {
          "title": "Add to lower label",
          "expression": "20 + 10 = 30",
          "explanation": "The tick halfway between 20 and 40 is 30."
        }
      ],
      "finalAnswer": "30"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p3_bg_g1_v1",
      "variantFamilyId": "fam_p3_bar_graphs_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p3_bg_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_bg_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_bg_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p3_bg_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p3_bg_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Electricity bill bar chart",
      "setting": "Home mail",
      "steps": "Look at the monthly usage bar chart on a Singapore utility bill and ask which month was highest and the approximate difference."
    },
    "commonMisconceptions": [
      {
        "code": "counts_lines_not_spaces",
        "title": "Assumes every small grid line = 1",
        "remediation": "Always compute gap ÷ number of spaces before reading bars."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_numbers_100k",
    "code": "P4-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Whole Numbers 1.1–1.6, p. 37). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p4_wn_1",
    "officialSyllabusRef": "P4 Whole Numbers 1.1–1.6",
    "officialPdfPage": 37,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Numbers up to 100 000 & Rounding (≈)",
    "level": "P4",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Numbers up to 100 000",
    "subtopic": "Ten thousands place value, rounding to nearest 10/100/1 000, use of ≈",
    "knowledgeComponents": [
      "Ten thousands place value",
      "Rounding rule (0–4 down, 5–9 up)",
      "Symbol ≈ meaning"
    ],
    "skills": [
      "Read/write 5-digit numbers",
      "Round to nearest 10, 100, and 1 000"
    ],
    "observableCompetency": "Value digits up to 100 000 and round accurately using ≈.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p3_numbers_10000"
    ],
    "summary": "Master 5-digit place value up to 100 000 and round numbers accurately using the approximation symbol ≈.",
    "conceptSteps": [
      "A 5-digit number adds the Ten Thousands (TTh) place to the left of Thousands.",
      "To round to a place (nearest 10, 100, or 1 000), look ONLY at the digit directly to its right.",
      "If that neighbour digit is 0–4, round down (keep place digit). If 5–9, round up (add 1 to place digit). Replace all digits to the right with 0s."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Use column thinking for digits right to left — rounding only inspects one column to the right.",
      "defaultA": 6,
      "defaultB": 4,
      "defaultC": 8,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Round 47 520 to the nearest 1 000.",
      "steps": [
        {
          "title": "Underline target place",
          "expression": "4[7] 520 (thousands = 7)",
          "explanation": "We want whole thousands."
        },
        {
          "title": "Inspect right neighbour",
          "expression": "Hundreds digit = 5",
          "explanation": "5 rounds UP."
        },
        {
          "title": "Round and zero trailing digits",
          "expression": "47 520 ≈ 48 000",
          "explanation": "Use ≈ for approximately equal."
        }
      ],
      "finalAnswer": "48 000"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_n100k_g1_v1",
      "variantFamilyId": "fam_p4_numbers_100k_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_n100k_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_n100k_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_n100k_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_n100k_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_n100k_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "HDB resale price rounding",
      "setting": "News reading",
      "steps": "Round real numbers under 100 000 (like concert tickets or marathon runners) to the nearest 100 and 1 000."
    },
    "commonMisconceptions": [
      {
        "code": "midpoint_rounds_up",
        "title": "Believes 25 500 rounds to 25 000",
        "remediation": "Always test the boundary by rounding it forward directly."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_four_ops_wn",
    "code": "P4-WN-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Whole Numbers 3.1–3.2, p. 37). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p4_wn_3",
    "officialSyllabusRef": "P4 Whole Numbers 3.1–3.2",
    "officialPdfPage": 37,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Multi-Digit Multiplication & Long Division",
    "level": "P4",
    "pathway": "Core",
    "strand": "Whole Numbers",
    "topic": "Four Operations",
    "subtopic": "4-digit × 1-digit, 3-digit × 2-digit, and 4-digit ÷ 1-digit",
    "knowledgeComponents": [
      "2-digit multiplication placeholder zero",
      "Partial products",
      "4-digit ÷ 1-digit with zero in quotient"
    ],
    "skills": [
      "Multiply 3-digit × 2-digit",
      "Divide 4-digit ÷ 1-digit accurately"
    ],
    "observableCompetency": "Execute multi-digit multiplication and division algorithms and verify reasonableness.",
    "slpDimensions": [
      "procedural_fluency",
      "self_monitoring",
      "strategy_selection"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_mult_div_6789",
      "p4_numbers_100k"
    ],
    "summary": "Multiply 3-digit by 2-digit numbers using partial products and divide 4-digit numbers cleanly by 1-digit divisors.",
    "conceptSteps": [
      "When multiplying by a 2-digit number (like × 24), multiply by the ones (× 4) AND by the tens (× 20 — remember the placeholder 0!), then add.",
      "Estimate first (e.g. 215 × 24 ≈ 200 × 25 = 5 000) to catch dropped placeholder zeros.",
      "For 4-digit ÷ 1-digit, work left to right and bring down one digit at a time; write 0 in the quotient when a digit is smaller than the divisor."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Area models split multiplication into smaller rectangles whose areas sum to the final product.",
      "defaultA": 8,
      "defaultB": 6,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Calculate 124 × 23.",
      "steps": [
        {
          "title": "Multiply by ones (3)",
          "expression": "124 × 3 = 372",
          "explanation": "First partial product."
        },
        {
          "title": "Multiply by tens (20)",
          "expression": "124 × 20 = 2 480",
          "explanation": "Place 0 in ones column first!"
        },
        {
          "title": "Sum partial products",
          "expression": "372 + 2 480 = 2 852",
          "explanation": "Estimate check: 120 × 25 = 3 000 ≈ 2 852."
        }
      ],
      "finalAnswer": "2 852"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_fo_g1_v1",
      "variantFamilyId": "fam_p4_four_ops_wn_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_fo_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fo_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fo_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fo_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fo_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Estimate-then-check challenge",
      "setting": "Study table",
      "steps": "Pick a 3-digit × 2-digit product, estimate it first by rounding, then compute exact partial products to see how close the estimate was."
    },
    "commonMisconceptions": [
      {
        "code": "dropped_quotient_zero",
        "title": "Drops internal zero in 4 216 ÷ 4 = 154",
        "remediation": "Always multiply quotient × divisor back to spot missing place value."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_mixed_improper",
    "code": "P4-FR-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Fractions 1.1, p. 37). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p4_frac_1",
    "officialSyllabusRef": "P4 Fractions 1.1",
    "officialPdfPage": 37,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Mixed Numbers & Improper Fractions",
    "level": "P4",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Mixed Numbers and Improper Fractions",
    "subtopic": "Converting between mixed numbers and improper fractions",
    "knowledgeComponents": [
      "Improper vs proper vs mixed",
      "Whole × D + N conversion",
      "Division with remainder conversion"
    ],
    "skills": [
      "Convert mixed ↔ improper fluently",
      "Simplify resulting mixed numbers"
    ],
    "observableCompetency": "Convert between mixed numbers and improper fractions accurately and visualise wholes.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p3_equiv_fractions"
    ],
    "summary": "Convert smoothly between improper fractions (numerator ≥ denominator) and mixed numbers (whole + fraction).",
    "conceptSteps": [
      "An improper fraction has numerator ≥ denominator (e.g. 7/4 = seven quarters, more than 1 whole).",
      "Mixed number → improper: multiply (Whole × Denominator) + Numerator, keeping the denominator.",
      "Improper → mixed number: divide Numerator by Denominator. Quotient = whole number, remainder = new numerator."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Remember each full strip equals D/D = 1 whole.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 4
    },
    "workedExample": {
      "problem": "Convert 11/4 into a mixed number.",
      "steps": [
        {
          "title": "Divide numerator by denominator",
          "expression": "11 ÷ 4 = 2 R 3",
          "explanation": "Two full groups of 4 fit inside 11, with 3 quarters left."
        },
        {
          "title": "Write mixed number",
          "expression": "2 3/4",
          "explanation": "2 wholes and 3/4."
        }
      ],
      "finalAnswer": "2 3/4"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_mi_g1_v1",
      "variantFamilyId": "fam_p4_mixed_improper_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_mi_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_mi_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_mi_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_mi_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_mi_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Orange wedge counting",
      "setting": "Fruit bowl",
      "steps": "Cut 2 apples into quarters and count aloud: 1/4, 2/4 … 5/4 (1 1/4) … 8/4 (2 wholes)."
    },
    "commonMisconceptions": [
      {
        "code": "still_improper",
        "title": "Leaves improper fraction next to a whole number",
        "remediation": "Remind that the fractional part must always be smaller than 1."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_fraction_of_set",
    "code": "P4-FR-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Fractions 2.1, p. 37). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p4_frac_2",
    "officialSyllabusRef": "P4 Fractions 2.1",
    "officialPdfPage": 37,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Fraction of a Set (Unitary Bar Model)",
    "level": "P4",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Fraction of a Set",
    "subtopic": "Finding part of a set using equal units",
    "knowledgeComponents": [
      "Unitary fraction method",
      "Total ÷ D × N",
      "Remainder fraction of a set"
    ],
    "skills": [
      "Compute fraction of a whole number",
      "Use bar models for remaining set"
    ],
    "observableCompetency": "Find fractional parts and remaining parts of sets in contextual problems.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p2_fraction_parts",
      "p3_mult_div_6789"
    ],
    "summary": "Find a fraction of a collection by dividing the whole into equal groups (1 unit) and multiplying by the numerator.",
    "conceptSteps": [
      "The denominator tells how many equal units make the whole set.",
      "Step 1: Find 1 unit = Total ÷ Denominator.",
      "Step 2: Multiply 1 unit by the numerator to get the requested part (or subtract to find the remainder!)."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Set total equal units to the denominator and shaded units to the numerator.",
      "defaultA": 3,
      "defaultB": 5,
      "defaultC": 6,
      "unit": "marbles"
    },
    "workedExample": {
      "problem": "Find 3/5 of 40 stickers.",
      "steps": [
        {
          "title": "Find 1 unit",
          "expression": "5 units = 40 → 1 unit = 40 ÷ 5 = 8",
          "explanation": "Split 40 into 5 equal parts."
        },
        {
          "title": "Find 3 units",
          "expression": "3 units = 3 × 8 = 24",
          "explanation": "Take 3 of those equal groups."
        }
      ],
      "finalAnswer": "24 stickers"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_fos_g1_v1",
      "variantFamilyId": "fam_p4_fraction_of_set_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_fos_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fos_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fos_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fos_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_fos_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Egg tray fractions",
      "setting": "Kitchen",
      "steps": "Use a carton of 12 eggs to find 1/3, 2/3, 3/4, and 5/6 of 12 visually."
    },
    "commonMisconceptions": [
      {
        "code": "divides_by_numerator",
        "title": "Divides total by numerator instead of denominator",
        "remediation": "Always draw the total bar split into D equal boxes first."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_decimals_3dp",
    "code": "P4-DE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Decimals 1.1–1.5, p. 38). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p4_dec_1",
    "officialSyllabusRef": "P4 Decimals 1.1–1.5",
    "officialPdfPage": 38,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Decimals up to 3 Decimal Places & Rounding",
    "level": "P4",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Decimals up to 3 decimal places",
    "subtopic": "Tenths, hundredths, thousandths, fraction conversion, rounding",
    "knowledgeComponents": [
      "Tenths/hundredths/thousandths",
      "Decimal ↔ fraction (factors of 10/100)",
      "Rounding decimals"
    ],
    "skills": [
      "Compare decimals with trailing zeros",
      "Convert decimals to simplest fractions",
      "Round to nearest whole / 1 d.p. / 2 d.p."
    ],
    "observableCompetency": "Interpret, compare, round, and convert decimals up to 3 decimal places.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p3_equiv_fractions"
    ],
    "summary": "Read tenths, hundredths, and thousandths, convert between decimals and fractions, and round decimals accurately.",
    "conceptSteps": [
      "After the decimal point, places go: tenths (0.1 = 1/10), hundredths (0.01 = 1/100), thousandths (0.001 = 1/1 000).",
      "To compare decimals (e.g. 0.4 vs 0.38), line up dots and pad trailing zeros: 0.40 > 0.38.",
      "To turn a fraction like 3/4 into a decimal, make its denominator 100: 3/4 = 75/100 = 0.75."
    ],
    "visual": {
      "type": "percent_grid",
      "caption": "A 10×10 grid shows 100 hundredths — each small square is 0.01 (1/100) and each column is 0.1 (1/10).",
      "defaultA": 35,
      "defaultB": 100,
      "labelA": "Hundredths shaded",
      "labelB": "Whole grid",
      "unit": "hundredths"
    },
    "workedExample": {
      "problem": "Express 3/5 as a decimal and round 4.386 to 2 decimal places.",
      "steps": [
        {
          "title": "Convert fraction denominator to 10",
          "expression": "3/5 = 6/10 = 0.6",
          "explanation": "Multiply top and bottom by 2."
        },
        {
          "title": "Round 4.386 to 2 d.p.",
          "expression": "Thousandths digit = 6 (≥ 5)",
          "explanation": "Round hundredths digit 8 up to 9 → 4.39."
        }
      ],
      "finalAnswer": "0.6; 4.39"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_d3_g1_v1",
      "variantFamilyId": "fam_p4_decimals_3dp_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_d3_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_d3_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_d3_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p4_d3_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_human_review",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p4_d3_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Stopwatch times ordering",
      "setting": "Sports TV",
      "steps": "Compare two sprint or swimming times (e.g. 10.4 s vs 10.38 s) and explain why the shorter time wins."
    },
    "commonMisconceptions": [
      {
        "code": "longer_decimal_bigger",
        "title": "Assumes 0.399 > 0.4 because it has more digits",
        "remediation": "Always pad decimals with trailing zeros so place values line up vertically."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_dec_add_sub",
    "code": "P4-DE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Decimals 2.1, p. 38). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p4_dec_2",
    "officialSyllabusRef": "P4 Decimals 2.1",
    "officialPdfPage": 38,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Adding & Subtracting Decimals (up to 2 d.p.)",
    "level": "P4",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Addition and Subtraction",
    "subtopic": "Aligning decimal points and adding/subtracting up to 2 d.p.",
    "knowledgeComponents": [
      "Vertical dot alignment",
      "Zero padding",
      "Decimal regrouping"
    ],
    "skills": [
      "Add mixed-length decimals",
      "Subtract decimal from whole number"
    ],
    "observableCompetency": "Add and subtract decimals up to 2 decimal places accurately.",
    "slpDimensions": [
      "procedural_fluency",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p4_decimals_3dp",
      "p3_money_add_sub"
    ],
    "summary": "Add and subtract decimals up to 2 decimal places by locking decimal points vertically and padding zeros.",
    "conceptSteps": [
      "Stack decimals so the decimal dots sit in ONE straight vertical line.",
      "Write a decimal point and zeros on whole numbers (e.g. 8 → 8.00) or trailing zero on tenths (3.4 → 3.40).",
      "Add or subtract right to left just like whole numbers, then bring the dot straight down."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Use part–whole thinking to check decimal subtraction by adding back.",
      "defaultA": 4,
      "defaultB": 6,
      "defaultC": 10,
      "unit": "m"
    },
    "workedExample": {
      "problem": "Find 6 − 2.45.",
      "steps": [
        {
          "title": "Pad whole number",
          "expression": "6 = 6.00",
          "explanation": "Line up tenths and hundredths."
        },
        {
          "title": "Count up cleanly",
          "expression": "2.45 + 0.55 = 3.00; 3.00 + 3.00 = 6.00",
          "explanation": "Total gap = 3.55."
        }
      ],
      "finalAnswer": "3.55"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_das_g1_v1",
      "variantFamilyId": "fam_p4_dec_add_sub_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_das_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_das_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_das_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_das_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_das_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Tape measure decimal sum",
      "setting": "Home DIY",
      "steps": "Measure two side-by-side table widths in metres (2 d.p.) and add them together."
    },
    "commonMisconceptions": [
      {
        "code": "right_aligned_decimals",
        "title": "Lines up rightmost digits instead of decimal points",
        "remediation": "Highlight the vertical dot column on grid paper before computing."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_dec_mult_div",
    "code": "P4-DE-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Decimals 3.1–3.3, p. 38). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p4_dec_3",
    "officialSyllabusRef": "P4 Decimals 3.1–3.3",
    "officialPdfPage": 38,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Multiplying & Dividing Decimals by 1-Digit Whole Numbers",
    "level": "P4",
    "pathway": "Core",
    "strand": "Fractions & Decimals",
    "topic": "Multiplication and Division",
    "subtopic": "Decimals (up to 2 d.p.) ×/÷ 1-digit, whole÷whole as decimal, rounding",
    "knowledgeComponents": [
      "Decimal × 1-digit",
      "Decimal ÷ 1-digit",
      "Whole ÷ whole decimal quotient",
      "Rounding quotient"
    ],
    "skills": [
      "Place decimal point accurately in products/quotients",
      "Extend whole dividend with .00"
    ],
    "observableCompetency": "Multiply/divide decimals by 1-digit whole numbers and round quotients to requested accuracy.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p4_dec_add_sub",
      "p3_mult_div_6789"
    ],
    "summary": "Multiply and divide decimals by 1-digit numbers, write whole-number division remainders as decimals, and round answers.",
    "conceptSteps": [
      "When multiplying a decimal by a 1-digit whole number, multiply normally and keep the exact same number of decimal places.",
      "When dividing, place the decimal point in the quotient directly above the decimal point inside the dividend.",
      "Need a decimal quotient for 7 ÷ 4? Rewrite 7 as 7.00 and keep dividing: 7.00 ÷ 4 = 1.75."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Equal sharing works for decimals too — split 1 whole into 10 tenths or 100 hundredths to share evenly.",
      "defaultA": 1,
      "defaultB": 4,
      "defaultC": 5,
      "unit": "m"
    },
    "workedExample": {
      "problem": "Divide 15 by 4 and express the answer as a decimal.",
      "steps": [
        {
          "title": "Add decimal zeros",
          "expression": "15 = 15.00",
          "explanation": "Value does not change."
        },
        {
          "title": "Divide left to right",
          "expression": "15 ÷ 4 = 3 R 3 → 30 tenths ÷ 4 = 7 R 2 → 20 hundredths ÷ 4 = 5",
          "explanation": "Keep decimal dot aligned."
        },
        {
          "title": "Check back",
          "expression": "3.75 × 4 = 15.00",
          "explanation": "Exact!"
        }
      ],
      "finalAnswer": "3.75"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_dmd_g1_v1",
      "variantFamilyId": "fam_p4_dec_mult_div_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_dmd_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_dmd_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_dmd_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_dmd_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_dmd_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Splitting a café bill",
      "setting": "Weekend snack",
      "steps": "Divide a $10.00 or $15.00 snack cost equally among 4 people to see exact quarters ($2.50, $3.75)."
    },
    "commonMisconceptions": [
      {
        "code": "stops_before_decimal",
        "title": "Writes remainder as decimal digits (9 ÷ 4 = 2.1)",
        "remediation": "Show that remainder 1 shared by 4 equals 0.25, NOT 0.1."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_area_perim_composite",
    "code": "P4-AV-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Area and Perimeter 1.1–1.3, p. 39). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p4_av_1",
    "officialSyllabusRef": "P4 Area and Perimeter 1.1–1.3",
    "officialPdfPage": 39,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Missing Side Lengths & Composite Rectangles",
    "level": "P4",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Area and Perimeter",
    "subtopic": "Finding missing side from area/perimeter; composite squares & rectangles",
    "knowledgeComponents": [
      "Missing dimension from area",
      "Half-perimeter rule",
      "Decomposing composite shapes"
    ],
    "skills": [
      "Find side of square from perimeter/area",
      "Split composite figures cleanly"
    ],
    "observableCompetency": "Determine unknown dimensions and compute area and perimeter of composite figures made of rectangles and squares.",
    "slpDimensions": [
      "conceptual_understanding",
      "strategy_selection",
      "multi_step_problem_solving"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_area_perimeter"
    ],
    "summary": "Work backwards from area or perimeter to find unknown dimensions, and break L-shapes into simple rectangles.",
    "conceptSteps": [
      "If Area and Length are known: Breadth = Area ÷ Length. For a square given Perimeter: Side = Perimeter ÷ 4.",
      "For a rectangle given Perimeter and Length: Half-Perimeter (L + B) = Perimeter ÷ 2, then B = Half-Perimeter − L.",
      "For composite L-shapes, split into 2 non-overlapping rectangles (or subtract a cut-out corner) to find total area."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Use area = L × B and perimeter = 2 × (L + B) to check reverse problems.",
      "defaultA": 8,
      "defaultB": 5,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A rectangle has a perimeter of 30 cm and a length of 9 cm. Find its breadth and area.",
      "steps": [
        {
          "title": "Find half-perimeter (L + B)",
          "expression": "30 ÷ 2 = 15 cm",
          "explanation": "One length + one breadth = half the border."
        },
        {
          "title": "Find breadth",
          "expression": "15 − 9 = 6 cm",
          "explanation": "Breadth is 6 cm."
        },
        {
          "title": "Find area",
          "expression": "9 × 6 = 54 cm²",
          "explanation": "Multiply length × breadth."
        }
      ],
      "finalAnswer": "Breadth = 6 cm, Area = 54 cm²"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_apc_g1_v1",
      "variantFamilyId": "fam_p4_area_perim_composite_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_apc_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_apc_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_apc_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_apc_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_apc_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Floor tile room plan",
      "setting": "Bedroom",
      "steps": "Sketch an L-shaped room corner on grid paper and compute its area using both splitting and big-minus-corner."
    },
    "commonMisconceptions": [
      {
        "code": "div_area_by_4",
        "title": "Divides square area by 4 instead of finding n × n",
        "remediation": "Test answer back: (side × side) must equal the given area."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_rect_square_props",
    "code": "P4-GE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Rectangle and Square 2.1–2.2, p. 39). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p4_geo_2",
    "officialSyllabusRef": "P4 Rectangle and Square 2.1–2.2",
    "officialPdfPage": 39,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Properties of Rectangles & Squares (excl. diagonals)",
    "level": "P4",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Rectangle and Square",
    "subtopic": "Side, parallel, and right-angle properties to find unknown lengths & angles",
    "knowledgeComponents": [
      "Rectangle side/angle properties",
      "Square as special rectangle",
      "Complementary 90° corner angles"
    ],
    "skills": [
      "Find missing side lengths in figures",
      "Find missing angle inside a 90° corner"
    ],
    "observableCompetency": "Use side and right-angle properties (excluding diagonals) to find missing lengths and angles.",
    "slpDimensions": [
      "conceptual_understanding",
      "logical_reasoning",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p3_perp_parallel",
      "p4_angles_turns"
    ],
    "summary": "Apply equal opposite/all sides and 90° corners of rectangles and squares to solve missing lengths and split angles.",
    "conceptSteps": [
      "A rectangle has 2 pairs of equal parallel opposite sides and 4 right angles (90° each).",
      "A square is a special rectangle where ALL 4 sides are equal, opposite sides are parallel, and all 4 angles are 90°.",
      "If a line splits a corner of a rectangle into two angles, those two angles always sum to 90°."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Every corner of a rectangle or square is exactly 90° — parts of that corner sum to 90°.",
      "defaultA": 90,
      "defaultB": 1,
      "unit": "°"
    },
    "workedExample": {
      "problem": "In rectangle PQRS, a line inside corner P splits the 90° corner into ∠a and 38°. Find ∠a.",
      "steps": [
        {
          "title": "Recall corner property",
          "expression": "∠a + 38° = 90°",
          "explanation": "Every rectangle corner is a right angle."
        },
        {
          "title": "Subtract known part",
          "expression": "∠a = 90° − 38° = 52°",
          "explanation": "Check: 52° + 38° = 90°."
        }
      ],
      "finalAnswer": "52°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_rs_g1_v1",
      "variantFamilyId": "fam_p4_rect_square_props_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_rs_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_rs_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_rs_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_rs_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_rs_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Origami square check",
      "setting": "Craft table",
      "steps": "Fold a rectangular A4 sheet corner-to-edge to verify how a square keeps 4 equal sides and 4 right angles."
    },
    "commonMisconceptions": [
      {
        "code": "reversed_inclusion",
        "title": "Thinks every rectangle is a square",
        "remediation": "Show a long domino and check whether all 4 edges have equal length."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_line_symmetry",
    "code": "P4-GE-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Line Symmetry 3.1–3.3, p. 39). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p4_geo_3",
    "officialSyllabusRef": "P4 Line Symmetry 3.1–3.3",
    "officialPdfPage": 39,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Line Symmetry & Completing Symmetric Figures",
    "level": "P4",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Line Symmetry",
    "subtopic": "Identifying symmetric figures, testing lines of symmetry, grid reflection",
    "knowledgeComponents": [
      "Exact fold match criterion",
      "Lines of symmetry count",
      "Perpendicular grid reflection"
    ],
    "skills": [
      "Count lines of symmetry",
      "Identify false fold lines",
      "Mirror grid coordinates"
    ],
    "observableCompetency": "Identify symmetric figures and valid lines of symmetry, and complete symmetric figures on a grid.",
    "slpDimensions": [
      "representation_skills",
      "logical_reasoning",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p1_2d_shapes",
      "p4_rect_square_props"
    ],
    "summary": "Test whether a fold line maps one half of a shape exactly onto the other and mirror points across a square grid.",
    "conceptSteps": [
      "A line of symmetry divides a figure into two halves that match point-for-point when folded along that line.",
      "Warning: Having equal areas does NOT guarantee symmetry (a diagonal of a non-square rectangle cuts equal triangles, NOT mirror images!).",
      "On a square grid, every reflected corner must sit the exact same perpendicular distance on the opposite side of the line."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Draw an imaginary fold line straight down the middle — each side matches square for square.",
      "defaultA": 6,
      "defaultB": 4,
      "unit": "squares"
    },
    "workedExample": {
      "problem": "How many lines of symmetry does a non-square rectangle have?",
      "steps": [
        {
          "title": "Check vertical & horizontal midlines",
          "expression": "2 valid lines",
          "explanation": "Folding top-to-bottom or left-to-right matches perfectly."
        },
        {
          "title": "Check diagonals",
          "expression": "Do NOT fold cleanly",
          "explanation": "Corners miss each other when folded diagonally on a rectangle."
        }
      ],
      "finalAnswer": "2 lines of symmetry"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_sym_g1_v1",
      "variantFamilyId": "fam_p4_line_symmetry_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_sym_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_human_review",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p4_sym_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_sym_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_sym_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_sym_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Paper snowflake fold",
      "setting": "Craft corner",
      "steps": "Fold paper once, cut a shape, open it up, and count how many lines of symmetry appear on the unfolded figure."
    },
    "commonMisconceptions": [
      {
        "code": "equal_area_as_symmetry",
        "title": "Assumes any line cutting equal area is a symmetry line",
        "remediation": "Fold an A4 paper diagonally right in front of the learner to disprove instantly."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_nets_3d",
    "code": "P4-GE-04",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Nets 4.1–4.4, p. 39). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p4_geo_4",
    "officialSyllabusRef": "P4 Nets 4.1–4.4",
    "officialPdfPage": 39,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Nets & 2D Representations of 3D Solids",
    "level": "P4",
    "pathway": "Core",
    "strand": "Measurement & Geometry",
    "topic": "Nets",
    "subtopic": "Nets and 2D drawings of cube, cuboid, prism, and pyramid",
    "knowledgeComponents": [
      "Cube/cuboid face count (6)",
      "Pyramid vs prism nets",
      "Opposite-face folding test"
    ],
    "skills": [
      "Match net face inventory to 3D solid",
      "Reject overlapping invalid cube nets"
    ],
    "observableCompetency": "Identify 2D nets of cubes, cuboids, prisms, and pyramids and name the solid formed by a net.",
    "slpDimensions": [
      "representation_skills",
      "logical_reasoning",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p2_3d_shapes",
      "p4_line_symmetry"
    ],
    "summary": "Unfold 3D solids mentally into flat nets and match face counts and shapes to cubes, cuboids, prisms, and pyramids.",
    "conceptSteps": [
      "A net is a flat 2D pattern of connected faces that folds cleanly with no overlap to form a 3D solid.",
      "A cube net ALWAYS has exactly 6 identical squares. A cuboid net has 6 faces (matching opposite pairs).",
      "A square-based pyramid net has 1 square base + 4 triangles; a triangular prism net has 2 triangular bases + 3 rectangles."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Imagine each square tile as one face of a net — 6 connected squares can fold into a closed cube.",
      "defaultA": 4,
      "defaultB": 3,
      "unit": "squares"
    },
    "workedExample": {
      "problem": "A net consists of 2 identical triangles and 3 rectangles. Which solid does it form?",
      "steps": [
        {
          "title": "Spot triangular bases",
          "expression": "2 identical triangles",
          "explanation": "Prisms have 2 matching parallel bases."
        },
        {
          "title": "Check side faces",
          "expression": "3 rectangles connect edges",
          "explanation": "Each side of the triangle gets 1 rectangle."
        }
      ],
      "finalAnswer": "Triangular prism"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_net_g1_v1",
      "variantFamilyId": "fam_p4_nets_3d_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_net_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p4_net_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_net_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_net_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_net_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Unfold a tissue box",
      "setting": "Recycling bin",
      "steps": "Carefully unfold an empty cuboid carton along its glue seam, trace the net flat, and match opposite pairs."
    },
    "commonMisconceptions": [
      {
        "code": "prism_vs_pyramid",
        "title": "Confuses prism and pyramid nets",
        "remediation": "Always ask: “Are the side walls rectangles (prism) or triangles (pyramid)?”"
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p4_tables_lines_pies",
    "code": "P4-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P4 Tables, Line Graphs and Pie Charts 1.1–1.2, p. 40). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Representation and Interpretation",
    "officialTopicId": "moe25_p4_stat_1",
    "officialSyllabusRef": "P4 Tables, Line Graphs and Pie Charts 1.1–1.2",
    "officialPdfPage": 40,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Tables, Line Graphs & Pie Charts",
    "level": "P4",
    "pathway": "Core",
    "strand": "Data Analysis",
    "topic": "Tables, Line Graphs and Pie Charts",
    "subtopic": "Completing tables; reading trends in line graphs and parts of pie charts",
    "knowledgeComponents": [
      "Two-way table completion",
      "Line graph trend/steepness",
      "Pie chart fractional slices"
    ],
    "skills": [
      "Compute missing table cells",
      "Find period of greatest increase",
      "Interpret pie chart halves/quarters"
    ],
    "observableCompetency": "Complete tables and interpret data from tables, line graphs, and pie charts.",
    "slpDimensions": [
      "representation_skills",
      "problem_interpretation",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p3_bar_graphs"
    ],
    "summary": "Fill missing table totals, spot rising/falling trends on line graphs, and read fractional slices on pie charts.",
    "conceptSteps": [
      "In a two-way table, each row sum and column sum must match the grand total.",
      "A line graph shows change over time: a steeper upward slope means a faster increase; a flat line means zero change.",
      "A pie chart shows parts of ONE whole circle (total = 100%, or 1 whole). A half-circle = 1/2, quarter-circle = 1/4."
    ],
    "visual": {
      "type": "percent_grid",
      "caption": "Pie chart slices behave like parts of 1 whole — a quarter slice is 1/4 (25%), a half is 1/2 (50%).",
      "defaultA": 25,
      "defaultB": 80,
      "labelA": "Slice share",
      "labelB": "Whole total",
      "unit": "pupils"
    },
    "workedExample": {
      "problem": "A pie chart shows transport for 40 students: Bus = 1/2 of the circle, Walk = 1/4, Car = remaining slice. How many walk or take a car?",
      "steps": [
        {
          "title": "Find Bus count",
          "expression": "1/2 of 40 = 20 students",
          "explanation": "Half the circle."
        },
        {
          "title": "Find Walk + Car remainder",
          "expression": "40 − 20 = 20 students",
          "explanation": "Walk (1/4 = 10) + Car (1/4 = 10) = 20."
        }
      ],
      "finalAnswer": "20 students"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p4_tlp_g1_v1",
      "variantFamilyId": "fam_p4_tables_lines_pies_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p4_tlp_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_tlp_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_tlp_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_tlp_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p4_tlp_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Weekend screen/sleep pie chart",
      "setting": "Study desk",
      "steps": "Draw a circle representing 4 hours, split into halves and quarters to show reading, play, and chores."
    },
    "commonMisconceptions": [
      {
        "code": "flat_equals_zero",
        "title": "Reads horizontal line as value = 0",
        "remediation": "Read both y-axis endpoints aloud (e.g. 16 cm to 16 cm → stayed 16 cm)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_numbers_10m",
    "code": "P5S-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Whole Numbers 1.1, p. 41). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p5s_wn_1",
    "officialSyllabusRef": "P5 Standard Whole Numbers 1.1",
    "officialPdfPage": 41,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Numbers up to 10 Million",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Whole Numbers",
    "topic": "Numbers up to 10 million",
    "subtopic": "Reading and writing large numbers in numerals and words",
    "knowledgeComponents": [
      "Millions place value",
      "Periods of three digits",
      "Numerals to words and back"
    ],
    "skills": [
      "Write numbers up to 10 million in numerals",
      "Read digit values across periods"
    ],
    "observableCompetency": "Accurately read and write numbers up to 10 million in numerals and words.",
    "slpDimensions": [
      "representation_skills",
      "conceptual_understanding",
      "knowledge_retrieval"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 1,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p4_numbers_100k"
    ],
    "summary": "Read and write numbers up to 10 000 000 by grouping digits into ones, thousands, and millions periods.",
    "conceptSteps": [
      "Group digits from the right in threes: ones period, thousands period, and millions period.",
      "In 4 205 630, the 4 is in the millions place (4 000 000), 205 is in the thousands group, and 630 is in the ones group.",
      "Use zeros as placeholders whenever a column or group has no value."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Each period of three digits repeats the hundreds–tens–ones pattern.",
      "defaultA": 4,
      "defaultB": 2,
      "defaultC": 5,
      "unit": "place value"
    },
    "workedExample": {
      "problem": "Write \"three million, forty-eight thousand, and nine\" in numerals.",
      "steps": [
        {
          "title": "Millions period",
          "expression": "3 → 3 _ _ _ _ _ _",
          "explanation": "Place 3 in the millions column."
        },
        {
          "title": "Thousands period",
          "expression": "048",
          "explanation": "Zero holds the hundred-thousands place."
        },
        {
          "title": "Ones period",
          "expression": "009",
          "explanation": "Zeros hold the hundreds and tens places."
        }
      ],
      "finalAnswer": "3 048 009"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_n10m_g1_v1",
      "variantFamilyId": "fam_p5s_numbers_10m_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_n10m_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_n10m_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_n10m_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_n10m_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_n10m_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Newspaper Headline Numbers",
      "setting": "Reading Singapore news or MRT ridership stats",
      "steps": "Spot a number in the millions and ask your child to split it into millions, thousands, and ones."
    },
    "commonMisconceptions": [
      {
        "code": "dropped_million_period",
        "title": "Missing placeholder zeros",
        "remediation": "Always draw three period boxes (M | Th | O) and fill empty slots with zeros."
      },
      {
        "code": "shifted_zero_in_thousands",
        "title": "Misreading 030 as 300",
        "remediation": "Read each 3-digit period separately before attaching its period name."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_four_ops_order",
    "code": "P5S-WN-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Whole Numbers 2.1–2.3, p. 41). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p5s_wn_2",
    "officialSyllabusRef": "P5 Standard Whole Numbers 2.1–2.3",
    "officialPdfPage": 41,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Powers of 10, Order of Operations & Brackets",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Whole Numbers",
    "topic": "Four Operations",
    "subtopic": "×/÷ by 10, 100, 1000 and multiples; order of operations and brackets (without calculator)",
    "knowledgeComponents": [
      "Multiplying/dividing by 10/100/1000 and multiples",
      "Precedence of ×/÷ over +/−",
      "Brackets override order"
    ],
    "skills": [
      "Evaluate multi-step expressions mentally",
      "Apply left-to-right rule for equal-priority operations"
    ],
    "observableCompetency": "Compute whole-number expressions using powers of 10, brackets, and order of operations without a calculator.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p4_four_ops_wn"
    ],
    "summary": "Multiply/divide by 10, 100, 1000 and apply the exact order of operations with brackets without a calculator.",
    "conceptSteps": [
      "When multiplying by 10, 100, or 1000, digits shift 1, 2, or 3 places left. For multiples like ×30, multiply by 3 then ×10.",
      "Order of operations: (1) Brackets first, (2) Multiplication and Division from left to right, (3) Addition and Subtraction from left to right.",
      "Never blindly work strictly left-to-right when × or ÷ appears after + or −."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Group bracketed expressions as a single combined part before finishing.",
      "defaultA": 12,
      "defaultB": 18,
      "defaultC": 30,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Evaluate without a calculator: 40 − (6 + 4) × 3 + 12 ÷ 4",
      "steps": [
        {
          "title": "Brackets first",
          "expression": "6 + 4 = 10",
          "explanation": "Rewrite: 40 − 10 × 3 + 12 ÷ 4."
        },
        {
          "title": "× and ÷ left to right",
          "expression": "10 × 3 = 30; 12 ÷ 4 = 3",
          "explanation": "Rewrite: 40 − 30 + 3."
        },
        {
          "title": "− and + left to right",
          "expression": "40 − 30 = 10; 10 + 3 = 13",
          "explanation": "Do not add 30 + 3 before subtracting."
        }
      ],
      "finalAnswer": "13"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_ops_g1_v1",
      "variantFamilyId": "fam_p5s_four_ops_order_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_ops_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ops_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ops_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ops_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ops_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Target Number with Brackets",
      "setting": "Card or mental math game at the table",
      "steps": "Pick 3 numbers (e.g., 4, 6, 2) and ask how moving brackets changes the result of 4 + 6 × 2."
    },
    "commonMisconceptions": [
      {
        "code": "left_to_right_override",
        "title": "Ignoring order of operations",
        "remediation": "Underline brackets first, circle ×/÷ terms, then solve +/− left to right."
      },
      {
        "code": "add_before_subtract_trap",
        "title": "Always adding before subtracting",
        "remediation": "Addition and subtraction have equal priority — always move left to right."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_frac_division",
    "code": "P5S-FR-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Fractions 1.1–1.2, p. 41). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p5s_frac_1",
    "officialSyllabusRef": "P5 Standard Fractions 1.1–1.2",
    "officialPdfPage": 41,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Fractions as Division & Converting to Decimals",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Fractions & Decimals",
    "topic": "Fraction and Division",
    "subtopic": "Whole ÷ whole as a fraction and expressing fractions as decimals",
    "knowledgeComponents": [
      "Quotient as a fraction a/b",
      "Converting fractions to decimals"
    ],
    "skills": [
      "Write whole ÷ whole in simplest fraction form",
      "Express common fractions as decimals"
    ],
    "observableCompetency": "Connect division statements directly to fractions and convert fractions to exact decimals.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p4_mixed_improper",
      "p4_decimals_3dp"
    ],
    "summary": "Interpret division of whole numbers as fractions (a ÷ b = a/b) and convert fractions to decimals.",
    "conceptSteps": [
      "Sharing a equal items among b people gives each person a ÷ b = a/b.",
      "To express a fraction as a decimal, make the denominator 10, 100, or 1000 — or use long division (numerator ÷ denominator).",
      "Simplify fractions and write improper answers as mixed numbers where helpful."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Sharing 3 wholes among 4 equal groups gives 3/4 = 0.75 per group.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 8,
      "unit": "wholes"
    },
    "workedExample": {
      "problem": "Express 5 ÷ 4 as a mixed number and as a decimal.",
      "steps": [
        {
          "title": "Write as fraction",
          "expression": "5 ÷ 4 = 5/4",
          "explanation": "Dividend becomes numerator; divisor becomes denominator."
        },
        {
          "title": "Mixed number",
          "expression": "5/4 = 1 1/4",
          "explanation": "4 quarters make 1 whole with 1 quarter left."
        },
        {
          "title": "Convert to decimal",
          "expression": "1/4 = 25/100 = 0.25 → 1.25",
          "explanation": "Multiply numerator and denominator by 25."
        }
      ],
      "finalAnswer": "1 1/4 or 1.25"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_fd_g1_v1",
      "variantFamilyId": "fam_p5s_frac_division_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_fd_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_fd_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_fd_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_fd_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_fd_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Fair Snack Sharing",
      "setting": "Kitchen table with biscuits or fruit",
      "steps": "Ask how much each person gets if 3 snacks are shared among 4 people, then write it as both a fraction and a decimal."
    },
    "commonMisconceptions": [
      {
        "code": "swapped_dividend_divisor",
        "title": "Flipping numerator and denominator",
        "remediation": "Always ask: \"What is being shared?\" That amount goes on top."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_dec_ops_convert",
    "code": "P5S-DE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Decimals 1.1–1.2, p. 41). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p5s_dec_1",
    "officialSyllabusRef": "P5 Standard Decimals 1.1–1.2",
    "officialPdfPage": 41,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Decimals ×/÷ 10, 100, 1000 & Unit Conversion",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Fractions & Decimals",
    "topic": "Four Operations",
    "subtopic": "×/÷ decimals by 10/100/1000 and multiples; metric unit conversions in decimal form",
    "knowledgeComponents": [
      "Decimal shift for ×/÷ 10/100/1000",
      "Multiples of powers of 10",
      "Metric conversion in decimal form"
    ],
    "skills": [
      "Compute decimal ×/÷ 10/100/1000 without calculator",
      "Convert between larger and smaller metric units"
    ],
    "observableCompetency": "Accurately shift decimal places for powers of 10 and convert metric measurements in decimal form.",
    "slpDimensions": [
      "procedural_fluency",
      "representation_skills",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p4_dec_mult_div",
      "p3_compound_units"
    ],
    "summary": "Multiply and divide decimals up to 3 d.p. by powers of 10 and convert metric units cleanly using decimals.",
    "conceptSteps": [
      "Multiplying by 10, 100, or 1000 shifts digits left (decimal point moves right 1, 2, or 3 places).",
      "Dividing shifts digits right (decimal point moves left).",
      "Metric factors: 1 km = 1000 m, 1 m = 100 cm, 1 kg = 1000 g, 1 ℓ = 1000 ml."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Digits shift left when multiplying by 10 and right when dividing by 10.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 5,
      "unit": "place shift"
    },
    "workedExample": {
      "problem": "Convert 4.08 km to metres, and find 0.36 ÷ 40.",
      "steps": [
        {
          "title": "km to m",
          "expression": "4.08 × 1000 = 4 080 m",
          "explanation": "Shift decimal point 3 places right."
        },
        {
          "title": "Divide by 10",
          "expression": "0.36 ÷ 10 = 0.036",
          "explanation": "Break ÷40 into ÷10 then ÷4."
        },
        {
          "title": "Divide by 4",
          "expression": "0.036 ÷ 4 = 0.009",
          "explanation": "36 thousandths ÷ 4 = 9 thousandths."
        }
      ],
      "finalAnswer": "4 080 m; 0.009"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_do_g1_v1",
      "variantFamilyId": "fam_p5s_dec_ops_convert_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_do_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_do_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_do_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_do_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_do_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Grocery Label Conversions",
      "setting": "Kitchen pantry",
      "steps": "Pick bottles showing 1.5 ℓ or 0.75 kg and practise converting them mentally into ml and g."
    },
    "commonMisconceptions": [
      {
        "code": "m_cm_uses_1000",
        "title": "Multiplying metres by 1000",
        "remediation": "Highlight centi = hundred (1 m = 100 cm) vs kilo/milli = thousand."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_volume_cuboid",
    "code": "P5S-AV-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Area and Volume 2.1–2.6, p. 42). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p5s_av_2",
    "officialSyllabusRef": "P5 Standard Area and Volume 2.1–2.6",
    "officialPdfPage": 42,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Volume of Cube, Cuboid & Liquid Tanks",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Volume of Cube and Cuboid",
    "subtopic": "Unit cubes, cm³/m³, V = L × B × H, liquid volume, and ℓ/ml ↔ cm³",
    "knowledgeComponents": [
      "Unit cubes and cubic units",
      "Cuboid volume formula",
      "Liquid tank volume",
      "ℓ/ml and cm³ equivalence"
    ],
    "skills": [
      "Compute cube/cuboid volume",
      "Convert cm³ to litres and millilitres"
    ],
    "observableCompetency": "Find volumes of cubes, cuboids, and water in rectangular tanks using cm³ and ℓ/ml.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "multi_step_problem_solving"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 13,
    "prerequisites": [
      "p4_area_perim_composite"
    ],
    "summary": "Calculate the volume of cubes, cuboids, and liquid in rectangular tanks, linking 1 ml = 1 cm³ and 1 ℓ = 1000 cm³.",
    "conceptSteps": [
      "Volume measures 3D space in cubic units (cm³ or m³). For a cuboid, Volume = Length × Breadth × Height.",
      "For a cube, all three edges are equal, so Volume = Edge × Edge × Edge.",
      "Liquid equivalence: 1 cm³ = 1 ml, and 1 000 cm³ = 1 ℓ."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Base area (L × B) is one layer of cubes — multiply by height (layers) to find volume.",
      "defaultA": 5,
      "defaultB": 4,
      "defaultC": 3,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A rectangular tank is 25 cm long, 16 cm wide, and holds water to a height of 10 cm. How many litres of water are inside?",
      "steps": [
        {
          "title": "Find volume in cm³",
          "expression": "25 × 16 × 10 = 4 000 cm³",
          "explanation": "Use water height (10 cm), not tank height if different."
        },
        {
          "title": "Convert to ml",
          "expression": "4 000 cm³ = 4 000 ml",
          "explanation": "1 cm³ equals 1 ml."
        },
        {
          "title": "Convert to litres",
          "expression": "4 000 ÷ 1000 = 4 ℓ",
          "explanation": "1 000 cm³ = 1 ℓ."
        }
      ],
      "finalAnswer": "4 ℓ"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_vol_g1_v1",
      "variantFamilyId": "fam_p5s_volume_cuboid_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_vol_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_vol_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_vol_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_vol_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_vol_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Measure a Carton",
      "setting": "Kitchen milk or juice carton",
      "steps": "Measure L, B, H of a rectangular carton in cm, compute its volume, and compare to the ml printed on the pack."
    },
    "commonMisconceptions": [
      {
        "code": "cube_edge_times_3",
        "title": "Multiplying edge by 3 instead of cubing",
        "remediation": "Build a 2×2×2 cube model (8 unit cubes, not 6) to show why V = e × e × e."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_angles_properties",
    "code": "P5S-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Geometry 1.1–1.4, p. 42). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p5s_geo_1",
    "officialSyllabusRef": "P5 Standard Geometry 1.1–1.4",
    "officialPdfPage": 42,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Angles on a Straight Line, Point & Vertically Opposite",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Angles",
    "subtopic": "Angles on a straight line, at a point, vertically opposite, and unknown angles",
    "knowledgeComponents": [
      "Straight line = 180°",
      "Around a point = 360°",
      "Vertically opposite angles are equal"
    ],
    "skills": [
      "Identify applicable angle rule",
      "Compute unknown angles accurately"
    ],
    "observableCompetency": "Find unknown angles using straight-line, point, and vertically opposite angle properties.",
    "slpDimensions": [
      "logical_reasoning",
      "conceptual_understanding",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p4_angles_turns"
    ],
    "summary": "Apply the three key angle facts (180°, 360°, and vertically opposite equality) to solve for unknown angles.",
    "conceptSteps": [
      "Angles on a straight line add up to 180°.",
      "Angles meeting at a single point add up to 360°.",
      "When two straight lines cross, vertically opposite angles are equal."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Spin the ray past 180° (straight line) all the way to 360° (full turn around a point).",
      "defaultA": 135,
      "defaultB": 180,
      "defaultC": 360,
      "unit": "°"
    },
    "workedExample": {
      "problem": "Two straight lines cross, forming an angle of 62°. Find the adjacent angle on the straight line and the vertically opposite angle.",
      "steps": [
        {
          "title": "Vertically opposite",
          "expression": "Opposite angle = 62°",
          "explanation": "Crossing straight lines make equal opposite angles."
        },
        {
          "title": "Straight line",
          "expression": "180° − 62° = 118°",
          "explanation": "Adjacent angles on one straight line sum to 180°."
        }
      ],
      "finalAnswer": "118° and 62°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_ang_g1_v1",
      "variantFamilyId": "fam_p5s_angles_properties_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_ang_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ang_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ang_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ang_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_ang_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Chopsticks X-Angles",
      "setting": "Dining table with two chopsticks",
      "steps": "Cross two chopsticks to form an X. Ask your child which pairs are equal and which pairs add to 180°."
    },
    "commonMisconceptions": [
      {
        "code": "confuse_180_360",
        "title": "Mixing up 180° and 360°",
        "remediation": "Trace a ruler edge for 180° (half turn) and spin all the way around for 360° (full turn)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_triangle_angles",
    "code": "P5S-GE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Geometry 2.1–2.3, p. 42). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p5s_geo_2",
    "officialSyllabusRef": "P5 Standard Geometry 2.1–2.3",
    "officialPdfPage": 42,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Triangles: Properties & Angle Sum of 180°",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Triangle",
    "subtopic": "Isosceles, equilateral, right-angled triangles and finding unknown angles",
    "knowledgeComponents": [
      "Triangle angle sum = 180°",
      "Equilateral/isosceles/right-angled properties"
    ],
    "skills": [
      "Classify triangle type from properties",
      "Calculate missing angles in triangles"
    ],
    "observableCompetency": "Find unknown angles using triangle classification properties and the 180° angle sum rule.",
    "slpDimensions": [
      "conceptual_understanding",
      "logical_reasoning",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 11,
    "prerequisites": [
      "p5s_angles_properties"
    ],
    "summary": "Use properties of isosceles, equilateral, and right-angled triangles plus the 180° angle sum to find unknown angles.",
    "conceptSteps": [
      "The three interior angles of any triangle always add up to 180°.",
      "Equilateral triangle: 3 equal sides and 3 equal angles of 60° each.",
      "Isosceles triangle: 2 equal sides and 2 equal base angles opposite them. Right-angled triangle: one angle is 90°."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "All three angles of any triangle unfold onto one straight line (180°).",
      "defaultA": 60,
      "defaultB": 120,
      "defaultC": 180,
      "unit": "°"
    },
    "workedExample": {
      "problem": "In an isosceles triangle, the top (unequal) angle is 40°. Find each equal base angle.",
      "steps": [
        {
          "title": "Subtract top angle",
          "expression": "180° − 40° = 140°",
          "explanation": "The two base angles share 140°."
        },
        {
          "title": "Divide by 2",
          "expression": "140° ÷ 2 = 70°",
          "explanation": "Base angles in an isosceles triangle are equal."
        }
      ],
      "finalAnswer": "70°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_tri_g1_v1",
      "variantFamilyId": "fam_p5s_triangle_angles_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_triangle_angles__p5s_tri_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_tri_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_triangle_angles__p5s_tri_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_triangle_angles__p5s_tri_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_triangle_angles__p5s_tri_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Paper Corner Tear",
      "setting": "Table with scrap paper and scissors",
      "steps": "Tear off the 3 corners of any paper triangle and line them up point-to-point — they always form a straight 180° line."
    },
    "commonMisconceptions": [
      {
        "code": "assuming_base_given",
        "title": "Treating any given angle as a base angle",
        "remediation": "Check tick marks on the equal sides; angles opposite equal sides are the equal pair."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5s_quadrilaterals",
    "code": "P5S-GE-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Standard Geometry 3.1–3.2, p. 42). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p5s_geo_3",
    "officialSyllabusRef": "P5 Standard Geometry 3.1–3.2",
    "officialPdfPage": 42,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Parallelogram, Rhombus & Trapezium Properties",
    "level": "P5",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Parallelogram, Rhombus and Trapezium",
    "subtopic": "Side/angle properties and finding unknown angles without extra construction lines",
    "knowledgeComponents": [
      "Parallelogram/rhombus/trapezium properties",
      "Co-interior angles between parallel lines = 180°"
    ],
    "skills": [
      "Distinguish special quadrilaterals",
      "Find unknown interior angles"
    ],
    "observableCompetency": "Apply properties of parallelograms, rhombuses, and trapeziums to find unknown angles.",
    "slpDimensions": [
      "conceptual_understanding",
      "logical_reasoning",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p5s_angles_properties",
      "p4_rect_square_props"
    ],
    "summary": "Identify properties of parallelograms, rhombuses, and trapeziums and compute unknown angles using parallel-line pairs summing to 180°.",
    "conceptSteps": [
      "Parallelogram: 2 pairs of parallel opposite sides; opposite angles are equal; angles between parallel sides sum to 180°.",
      "Rhombus: a parallelogram with all 4 sides equal (so opposite angles equal, and diagonals divide it into isosceles triangles).",
      "Trapezium: exactly 1 pair of parallel sides; each pair of angles between the parallel sides sums to 180°."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Angles between two parallel sides always pair up to make 180°.",
      "defaultA": 70,
      "defaultB": 110,
      "defaultC": 180,
      "unit": "°"
    },
    "workedExample": {
      "problem": "ABCD is a parallelogram where ∠ABC = 115°. Find ∠BCD and ∠CDA.",
      "steps": [
        {
          "title": "Parallel pair",
          "expression": "∠BCD = 180° − 115° = 65°",
          "explanation": "AB ∥ DC so adjacent angles between parallel sides sum to 180°."
        },
        {
          "title": "Opposite angle",
          "expression": "∠CDA = ∠ABC = 115°",
          "explanation": "Opposite angles in a parallelogram are equal."
        }
      ],
      "finalAnswer": "∠BCD = 65°, ∠CDA = 115°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5s_quad_g1_v1",
      "variantFamilyId": "fam_p5s_quadrilaterals_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5s_quad_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_quad_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_quad_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_quad_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5s_quad_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Shape Hunt Around Home",
      "setting": "Looking at floor tiles, HDB grilles, or bags",
      "steps": "Spot slanted four-sided shapes and decide if they have 1 pair of parallel sides (trapezium) or 2 pairs (parallelogram)."
    },
    "commonMisconceptions": [
      {
        "code": "trapezium_opp_equal",
        "title": "Assuming opposite angles are equal in a trapezium",
        "remediation": "Only parallelograms and rhombuses have equal opposite angles; trapeziums only guarantee co-interior 180° pairs between the parallel edges."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_numbers_10m",
    "code": "P5F-WN-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Whole Numbers 1.1–1.5, p. 45). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p5f_wn_1",
    "officialSyllabusRef": "P5 Foundation Whole Numbers 1.1–1.5",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Large Numbers, Comparing & Rounding (≈)",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Whole Numbers",
    "topic": "Numbers up to 10 million",
    "subtopic": "Reading/writing up to 10M; comparing ≤100 000; rounding to 10, 100, 1000; patterns and ≈",
    "knowledgeComponents": [
      "Numerals and words up to 10 million",
      "Comparing up to 100 000",
      "Rounding to 10/100/1000",
      "Use of ≈"
    ],
    "skills": [
      "Write numbers in numerals",
      "Round whole numbers accurately",
      "Continue number patterns"
    ],
    "observableCompetency": "Read, compare, extend patterns, and round whole numbers within Foundation scope.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_numbers_10000"
    ],
    "summary": "Read and write large numbers up to 10 million, compare numbers up to 100 000, and round to the nearest 10, 100, or 1000 using ≈.",
    "conceptSteps": [
      "Group digits in threes from the right (millions | thousands | ones) to read large numbers clearly.",
      "To round to the nearest 10, 100, or 1000, look at the digit just to the right: 5 or more rounds up; 4 or less stays down.",
      "Use the ≈ symbol to show an approximate rounded value."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Use place-value columns to compare left-to-right and spot the rounding digit.",
      "defaultA": 3,
      "defaultB": 6,
      "defaultC": 4,
      "unit": "place value"
    },
    "workedExample": {
      "problem": "Round 47 620 to the nearest thousand.",
      "steps": [
        {
          "title": "Underline thousands",
          "expression": "4[7] 620",
          "explanation": "The thousands digit is 7."
        },
        {
          "title": "Check hundreds digit",
          "expression": "6 ≥ 5 → round up",
          "explanation": "620 is closer to 1 000 than to 0."
        },
        {
          "title": "Write rounded value",
          "expression": "47 620 ≈ 48 000",
          "explanation": "Replace digits after thousands with zeros."
        }
      ],
      "finalAnswer": "48 000"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_n10m_g1_v1",
      "variantFamilyId": "fam_p5f_numbers_10m_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_n10m_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_n10m_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_n10m_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_n10m_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_n10m_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Grocery Bill Rounding",
      "setting": "Everyday supermarket receipt",
      "steps": "Pick a whole-dollar total like 48 or 124 and practise rounding to the nearest 10 or 100 together."
    },
    "commonMisconceptions": [
      {
        "code": "ignored_thousands_digit",
        "title": "Rounding or comparing the wrong column",
        "remediation": "Box the target place-value column and draw an arrow to its right neighbour."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_four_ops",
    "code": "P5F-WN-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Whole Numbers 2.1–2.6, p. 45). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "officialTopicId": "moe25_p5f_wn_2",
    "officialSyllabusRef": "P5 Foundation Whole Numbers 2.1–2.6",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Four Operations, ×/÷ 10/100/1000 & Brackets",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Whole Numbers",
    "topic": "Four Operations",
    "subtopic": "3-digit ±, 2×1 ×/÷, ×/÷ 10/100/1000 (no calculator), order of ops, and brackets",
    "knowledgeComponents": [
      "3-digit ± algorithms",
      "2×1 ×/÷ algorithms",
      "×/÷ by 10/100/1000",
      "Brackets and order of ops"
    ],
    "skills": [
      "Compute without a calculator",
      "Follow operation priority"
    ],
    "observableCompetency": "Solve Foundation whole-number operations accurately using brackets and powers of 10.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 11,
    "prerequisites": [
      "p3_add_sub_4digit"
    ],
    "summary": "Practise 3-digit addition/subtraction, 2-digit by 1-digit ×/÷, powers of 10, and order of operations with brackets without a calculator.",
    "conceptSteps": [
      "Always solve inside brackets first.",
      "Next do multiplication and division from left to right.",
      "Finish with addition and subtraction from left to right."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Treat the bracketed pair as one neat number first.",
      "defaultA": 6,
      "defaultB": 4,
      "defaultC": 10,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Evaluate without a calculator: 25 + (12 − 7) × 4",
      "steps": [
        {
          "title": "Brackets first",
          "expression": "12 − 7 = 5",
          "explanation": "Rewrite: 25 + 5 × 4."
        },
        {
          "title": "Multiply next",
          "expression": "5 × 4 = 20",
          "explanation": "Multiplication comes before addition."
        },
        {
          "title": "Add last",
          "expression": "25 + 20 = 45",
          "explanation": "Final value."
        }
      ],
      "finalAnswer": "45"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_ops_g1_v1",
      "variantFamilyId": "fam_p5f_four_ops_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_ops_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ops_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ops_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ops_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ops_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Quick Shop Total",
      "setting": "Convenience store or hawker centre",
      "steps": "Ask your child to figure out the total of 2 drinks plus 1 snack in their head before checking the receipt."
    },
    "commonMisconceptions": [
      {
        "code": "add_before_mult",
        "title": "Adding before multiplying",
        "remediation": "Put invisible boxes around multiplication/division terms before adding or subtracting."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_frac_concepts",
    "code": "P5F-FR-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Fractions 1.1–1.2, p. 45). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p5f_frac_1",
    "officialSyllabusRef": "P5 Foundation Fractions 1.1–1.2",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Fractions as Part of a Whole & Part of a Set",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Concepts of Fractions",
    "subtopic": "Understanding fraction as part of a whole and part of a set",
    "knowledgeComponents": [
      "Part of a whole",
      "Part of a set",
      "Equal-group division"
    ],
    "skills": [
      "Write fraction of shaded/selected items",
      "Compute fraction of a whole-number set"
    ],
    "observableCompetency": "Identify and compute fractions of both a single whole and a set of objects.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p2_fraction_parts"
    ],
    "summary": "Model fractions visually as equal parts of one whole or as a fractional count of a set of objects.",
    "conceptSteps": [
      "The denominator tells how many equal parts make the whole (or equal groups make the set).",
      "The numerator tells how many equal parts or groups are counted.",
      "To find a fraction of a set (e.g., 2/3 of 12), divide the total by the denominator first, then multiply by the numerator."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Denominator = total equal parts; numerator = shaded parts selected.",
      "defaultA": 2,
      "defaultB": 5,
      "defaultC": 10,
      "unit": "parts"
    },
    "workedExample": {
      "problem": "What is 2/3 of 15 marbles?",
      "steps": [
        {
          "title": "1 unit (1/3)",
          "expression": "15 ÷ 3 = 5",
          "explanation": "Split 15 marbles into 3 equal groups."
        },
        {
          "title": "2 units (2/3)",
          "expression": "5 × 2 = 10",
          "explanation": "Take 2 of those equal groups."
        }
      ],
      "finalAnswer": "10 marbles"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_fc_g1_v1",
      "variantFamilyId": "fam_p5f_frac_concepts_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_fc_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_fc_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_fc_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_fc_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_fc_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Sharing Grapes",
      "setting": "Fruit bowl snack",
      "steps": "Count 12 grapes and ask your child to show 1/3 and 2/3 by grouping them on a plate."
    },
    "commonMisconceptions": [
      {
        "code": "part_to_part_denom",
        "title": "Using the other part as the denominator",
        "remediation": "Always count ALL items together before writing the denominator."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_equiv_frac",
    "code": "P5F-FR-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Fractions 2.1–2.4, p. 45). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p5f_frac_2",
    "officialSyllabusRef": "P5 Foundation Fractions 2.1–2.4",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Equivalent Fractions, Simplest Form & Comparing",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Equivalent Fractions",
    "subtopic": "Equivalent fractions, simplest form, and comparing unlike fractions (denom ≤ 12)",
    "knowledgeComponents": [
      "Equivalent fraction scaling",
      "Simplest form",
      "Comparing unlike fractions ≤ 12"
    ],
    "skills": [
      "Find missing numerator/denominator",
      "Simplify fractions",
      "Compare fractions accurately"
    ],
    "observableCompetency": "Generate equivalent fractions, simplify, and compare unlike fractions with denominators up to 12.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_frac_concepts"
    ],
    "summary": "Build equivalent fractions, simplify fractions to lowest terms, and compare unlike fractions with denominators up to 12.",
    "conceptSteps": [
      "Multiply or divide both numerator and denominator by the same non-zero number to make an equivalent fraction.",
      "A fraction is in its simplest form when only 1 divides both top and bottom evenly.",
      "To compare unlike fractions, first rewrite them with a common denominator."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Align two strips to see when different denominators represent the exact same length.",
      "defaultA": 1,
      "defaultB": 2,
      "defaultC": 6,
      "unit": "whole"
    },
    "workedExample": {
      "problem": "Write 6/8 in its simplest form and compare it with 2/4.",
      "steps": [
        {
          "title": "Divide by 2",
          "expression": "6 ÷ 2 = 3; 8 ÷ 2 = 4 → 3/4",
          "explanation": "Only 1 divides both 3 and 4."
        },
        {
          "title": "Compare",
          "expression": "2/4 < 3/4",
          "explanation": "With matching denominator 4, compare numerators."
        }
      ],
      "finalAnswer": "3/4 (greater than 2/4)"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_ef_g1_v1",
      "variantFamilyId": "fam_p5f_equiv_frac_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_equiv_frac__p5f_ef_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ef_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_equiv_frac__p5f_ef_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ef_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5f_ef_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Folding Paper Strips",
      "setting": "Desk with scrap paper",
      "steps": "Fold one strip into halves and another into quarters to show 1/2 lines up exactly with 2/4."
    },
    "commonMisconceptions": [
      {
        "code": "bigger_denom_wins",
        "title": "Assuming bigger denominator means bigger fraction",
        "remediation": "Show fraction strips for 1/3 vs 1/9 — more slices means each slice is smaller."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_mixed_improper",
    "code": "P5F-FR-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Fractions 3.1, p. 45). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p5f_frac_3",
    "officialSyllabusRef": "P5 Foundation Fractions 3.1",
    "officialPdfPage": 45,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Mixed Numbers & Improper Fractions",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Mixed Numbers and Improper Fractions",
    "subtopic": "Converting between mixed numbers and improper fractions",
    "knowledgeComponents": [
      "Mixed number meaning",
      "Improper fraction meaning",
      "Two-way conversion"
    ],
    "skills": [
      "Convert mixed numbers to improper fractions",
      "Convert improper fractions to mixed numbers"
    ],
    "observableCompetency": "Translate cleanly between mixed numbers and improper fractions.",
    "slpDimensions": [
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p5f_equiv_frac"
    ],
    "summary": "Convert confidently between mixed numbers (wholes + fraction) and improper fractions (numerator ≥ denominator).",
    "conceptSteps": [
      "A mixed number combines a whole number and a proper fraction (like 1 1/4).",
      "An improper fraction has a numerator greater than or equal to the denominator (like 5/4).",
      "Mixed → improper: (whole × denominator + numerator) / denominator. Improper → mixed: divide top by bottom."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Count total equal parts across all strips to turn wholes into an improper fraction.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 4,
      "unit": "wholes"
    },
    "workedExample": {
      "problem": "Convert 2 1/3 into an improper fraction.",
      "steps": [
        {
          "title": "Wholes into thirds",
          "expression": "2 × 3 = 6 thirds",
          "explanation": "Each whole holds 3 thirds."
        },
        {
          "title": "Add remaining third",
          "expression": "6 + 1 = 7 thirds → 7/3",
          "explanation": "Denominator stays 3."
        }
      ],
      "finalAnswer": "7/3"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_mi_g1_v1",
      "variantFamilyId": "fam_p5f_mixed_improper_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_mi_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_mi_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_mi_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_mi_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p5f_mi_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Orange Quarter Count",
      "setting": "Fruit snack time",
      "steps": "Slice 2 oranges into quarters. Count 5 quarters together and say \"5 quarters is the same as 1 whole and 1 quarter\"."
    },
    "commonMisconceptions": [
      {
        "code": "multiplies_whole_num",
        "title": "Multiplying whole × numerator",
        "remediation": "Always multiply whole × denominator first, then add the numerator."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_decimals_3dp",
    "code": "P5F-DE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Decimals 1.1–1.5, p. 46). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p5f_dec_1",
    "officialSyllabusRef": "P5 Foundation Decimals 1.1–1.5",
    "officialPdfPage": 46,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Decimals up to 3 d.p., Fractions & Rounding",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Decimals up to 3 decimal places",
    "subtopic": "Tenths, hundredths, thousandths; compare; decimal↔fraction; round to whole/1 d.p./2 d.p.",
    "knowledgeComponents": [
      "Tenths/hundredths/thousandths",
      "Decimal↔fraction",
      "Rounding decimals"
    ],
    "skills": [
      "Compare decimals",
      "Convert simple fractions to decimals",
      "Round decimals"
    ],
    "observableCompetency": "Interpret, convert, compare, and round decimals up to 3 decimal places.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p2_money_decimals"
    ],
    "summary": "Read tenths, hundredths, and thousandths, convert between decimals and fractions, compare, and round decimals accurately.",
    "conceptSteps": [
      "After the decimal point: tenths (0.1), hundredths (0.01), thousandths (0.001).",
      "Compare decimals from left to right; add trailing zeros mentally so they share the same length.",
      "To round to 1 d.p., inspect the hundredths digit; 5 or more rounds up."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Columns continue right of the decimal point: tenths, hundredths, thousandths.",
      "defaultA": 2,
      "defaultB": 4,
      "defaultC": 7,
      "unit": "decimals"
    },
    "workedExample": {
      "problem": "Round 4.382 to 1 decimal place.",
      "steps": [
        {
          "title": "Underline tenths",
          "expression": "4.[3]82",
          "explanation": "First digit after the decimal point."
        },
        {
          "title": "Check hundredths",
          "expression": "8 ≥ 5 → round up",
          "explanation": "Increase tenths digit 3 to 4."
        }
      ],
      "finalAnswer": "4.4"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_d3_g1_v1",
      "variantFamilyId": "fam_p5f_decimals_3dp_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_d3_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_d3_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_d3_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_d3_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_d3_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Stopwatch Rounding",
      "setting": "Timer app on a phone",
      "steps": "Stop a timer at e.g. 4.38 seconds and ask your child to round it to the nearest second and to 1 d.p."
    },
    "commonMisconceptions": [
      {
        "code": "longer_decimal_bigger",
        "title": "Thinking 0.45 > 0.5",
        "remediation": "Always pad decimals with trailing zeros so both reach the same place value before comparing."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_dec_ops",
    "code": "P5F-DE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Decimals 2.1–2.3, p. 46). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p5f_dec_2",
    "officialSyllabusRef": "P5 Foundation Decimals 2.1–2.3",
    "officialPdfPage": 46,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Decimal ±, ×/÷ 10/100/1000 & Unit Conversion",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Four operations",
    "subtopic": "2 d.p. ±, ×/÷ 10/100/1000 (no calculator), and metric unit conversion in decimals",
    "knowledgeComponents": [
      "Decimal alignment for ±",
      "Powers of 10 shifts",
      "Metric decimal conversion"
    ],
    "skills": [
      "Add/subtract decimals accurately",
      "Convert units using decimal notation"
    ],
    "observableCompetency": "Compute 2 d.p. addition/subtraction, ×/÷ by 10/100/1000, and metric conversions without a calculator.",
    "slpDimensions": [
      "procedural_fluency",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_decimals_3dp"
    ],
    "summary": "Add/subtract decimals up to 2 d.p., multiply/divide by 10/100/1000 without a calculator, and convert metric units.",
    "conceptSteps": [
      "Line up the decimal points vertically when adding or subtracting decimals.",
      "×10/100/1000 shifts the decimal point right 1/2/3 places; ÷ shifts left.",
      "Metric units: 1 m = 100 cm; 1 km = 1000 m; 1 kg = 1000 g; 1 ℓ = 1000 ml."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Combine wholes and decimal parts separately when adding or subtracting.",
      "defaultA": 3,
      "defaultB": 2,
      "defaultC": 5,
      "unit": "units"
    },
    "workedExample": {
      "problem": "Find 4.5 + 1.25 and convert 1.4 km to metres.",
      "steps": [
        {
          "title": "Align points",
          "expression": "4.50 + 1.25 = 5.75",
          "explanation": "Pad 4.5 as 4.50."
        },
        {
          "title": "Multiply by 1000",
          "expression": "1.4 × 1000 = 1 400 m",
          "explanation": "1 km = 1000 m."
        }
      ],
      "finalAnswer": "5.75; 1 400 m"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_do_g1_v1",
      "variantFamilyId": "fam_p5f_dec_ops_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_do_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_do_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_do_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_do_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_do_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Receipt Subtraction Check",
      "setting": "Grocery checkout",
      "steps": "Pick two prices like $3.40 and $1.25 and check the sum or change from $5.00 mentally."
    },
    "commonMisconceptions": [
      {
        "code": "misaligned_point",
        "title": "Adding decimals from the right instead of decimal point",
        "remediation": "Always write the decimal points in a vertical line first."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_rate",
    "code": "P5F-RT-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Rate 1.1–1.2, p. 46). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Rate",
    "officialTopicId": "moe25_p5f_rate_1",
    "officialSyllabusRef": "P5 Foundation Rate 1.1–1.2",
    "officialPdfPage": 46,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Rate: Amount per Unit",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Ratio & Percentage",
    "topic": "Rate",
    "subtopic": "Rate per unit; finding rate, total amount, or number of units",
    "knowledgeComponents": [
      "Per-unit meaning of rate",
      "Rate × units = total",
      "Dividing to find rate or units"
    ],
    "skills": [
      "Find unit rate",
      "Scale unit rate to a total"
    ],
    "observableCompetency": "Find rate, total amount, or number of units given the other two quantities.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_four_ops"
    ],
    "summary": "Understand rate as quantity per 1 unit and solve simple everyday problems connecting rate, total, and number of units.",
    "conceptSteps": [
      "Rate tells how much of one quantity happens for 1 unit of another (e.g., $6 per hour, 50 pages per day).",
      "Total = Rate × Number of units.",
      "Rate = Total ÷ Number of units; Number of units = Total ÷ Rate."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Each equal bar represents 1 unit — multiply by the number of units to find the total.",
      "defaultA": 1,
      "defaultB": 4,
      "defaultC": 6,
      "unit": "units"
    },
    "workedExample": {
      "problem": "A tap pours 12 ℓ of water in 3 minutes. How much water does it pour per minute?",
      "steps": [
        {
          "title": "Divide by units",
          "expression": "12 ÷ 3 = 4",
          "explanation": "Share 12 ℓ equally across 3 minutes."
        },
        {
          "title": "Check by multiplying",
          "expression": "4 × 3 = 12 ℓ",
          "explanation": "Multiply the unit rate by the number of minutes to confirm."
        }
      ],
      "finalAnswer": "4 ℓ per minute"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_rt_g1_v1",
      "variantFamilyId": "fam_p5f_rate_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_rt_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rt_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rt_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rt_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rt_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Carpark Fee Estimate",
      "setting": "Mall or HDB carpark signboard",
      "steps": "Read the per-hour rate together and calculate the parking cost for 2, 3, or 4 hours."
    },
    "commonMisconceptions": [
      {
        "code": "multiplies_instead_of_divides",
        "title": "Multiplying when finding the unit rate",
        "remediation": "Draw 1 bar split into n equal units to show unit rate always divides total by n."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_time_24h",
    "code": "P5F-ME-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Measurement 1.1–1.4, p. 47). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Measurement",
    "officialTopicId": "moe25_p5f_meas_1",
    "officialSyllabusRef": "P5 Foundation Measurement 1.1–1.4",
    "officialPdfPage": 47,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Time: Conversion, Duration & 24-Hour Clock",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Time",
    "subtopic": "h/min conversion, start/end/duration, and 24-hour clock",
    "knowledgeComponents": [
      "60 min = 1 h",
      "Timeline duration jumps",
      "24-hour clock notation"
    ],
    "skills": [
      "Convert h and min to min",
      "Convert 12-hour and 24-hour times"
    ],
    "observableCompetency": "Calculate time durations and translate smoothly between 12-hour and 24-hour clock formats.",
    "slpDimensions": [
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p2_time_convert"
    ],
    "summary": "Convert hours and minutes, find start/end/duration using timelines, and read/write 24-hour clock times.",
    "conceptSteps": [
      "1 hour = 60 minutes (never 100!).",
      "For 24-hour clock: add 12 to PM hours (1:00 pm = 13 00), except 12:00 pm stays 12 00 and 12:00 am is 00 00.",
      "Use a timeline jumping to the next whole hour when finding durations."
    ],
    "visual": {
      "type": "number_bond",
      "caption": "Break total minutes into multiples of 60 (hours) and remaining minutes.",
      "defaultA": 60,
      "defaultB": 25,
      "defaultC": 85,
      "unit": "min"
    },
    "workedExample": {
      "problem": "Write 2:35 pm in 24-hour clock format, and convert 1 h 45 min to minutes.",
      "steps": [
        {
          "title": "Add 12 to PM hour",
          "expression": "2 + 12 = 14 → 14 35",
          "explanation": "Minutes stay unchanged."
        },
        {
          "title": "Convert hours",
          "expression": "60 + 45 = 105 min",
          "explanation": "1 h = 60 min."
        }
      ],
      "finalAnswer": "14 35; 105 min"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_tm_g1_v1",
      "variantFamilyId": "fam_p5f_time_24h_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_tm_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tm_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tm_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tm_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tm_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "MRT / Bus Arrival Board",
      "setting": "Transit app or bus stop display",
      "steps": "Spot a 24-hour timestamp on a schedule and practise converting it to am/pm together."
    },
    "commonMisconceptions": [
      {
        "code": "hour_is_100_min",
        "title": "Treating 1 hour as 100 minutes",
        "remediation": "Use a clock face or 60-minute timeline bar when crossing the hour mark."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_volume_units",
    "code": "P5F-AV-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Area and Volume 2.1–2.3, p. 47). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p5f_av_2",
    "officialSyllabusRef": "P5 Foundation Area and Volume 2.1–2.3",
    "officialPdfPage": 47,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Counting Unit Cubes & Cubic Units (cm³, m³)",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Volume of Cube and Cuboid",
    "subtopic": "Building solids with unit cubes, cubic units cm³/m³, and isometric representation",
    "knowledgeComponents": [
      "Unit cube counting",
      "Cubic units cm³ vs m³",
      "Layer-by-layer strategy"
    ],
    "skills": [
      "Count cubes in layered solids",
      "Choose cm³ vs m³ for real objects"
    ],
    "observableCompetency": "Determine volume by counting unit cubes and selecting appropriate cubic units.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p5f_perimeter_area_simple"
    ],
    "summary": "Measure the volume of 3D solids by counting unit cubes in layers and choosing appropriate cubic units (cm³ or m³).",
    "conceptSteps": [
      "A 1-cm unit cube has volume 1 cm³; a 1-m unit cube has volume 1 m³.",
      "To count cubes in a cuboid quickly, count one layer (rows × columns) and multiply by the number of layers.",
      "Remember to include hidden cubes supporting cubes above them."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Count squares in one layer first — then multiply by how many layers tall the solid is.",
      "defaultA": 4,
      "defaultB": 3,
      "defaultC": 2,
      "unit": "cubes"
    },
    "workedExample": {
      "problem": "A cuboid is made of 3 layers. Each layer has 4 rows of 2 unit cubes. Find its volume.",
      "steps": [
        {
          "title": "One layer",
          "expression": "4 × 2 = 8 cubes",
          "explanation": "Count base layer."
        },
        {
          "title": "All 3 layers",
          "expression": "8 × 3 = 24 cubic units",
          "explanation": "Multiply by height."
        }
      ],
      "finalAnswer": "24 cubic units"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_vu_g1_v1",
      "variantFamilyId": "fam_p5f_volume_units_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_vu_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_vu_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_vu_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_vu_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_vu_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Building Block Towers",
      "setting": "LEGO or wooden blocks",
      "steps": "Build a small 2×3×2 block wall and count the total blocks using layers instead of one by one."
    },
    "commonMisconceptions": [
      {
        "code": "area_vs_volume",
        "title": "Counting only visible faces instead of cubes",
        "remediation": "Always count layer by layer from the bottom up so hidden cubes are included."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_perp_parallel",
    "code": "P5F-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Geometry 1.1–1.2, p. 47). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p5f_geo_1",
    "officialSyllabusRef": "P5 Foundation Geometry 1.1–1.2",
    "officialPdfPage": 47,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Perpendicular & Parallel Lines",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Perpendicular and Parallel Lines",
    "subtopic": "Identifying and drawing perpendicular (⊥) and parallel (∥) lines",
    "knowledgeComponents": [
      "Perpendicular 90° test",
      "Parallel equal-gap test",
      "⊥ and ∥ symbols"
    ],
    "skills": [
      "Identify ⊥ and ∥ line pairs",
      "Distinguish meeting vs non-meeting lines"
    ],
    "observableCompetency": "Correctly recognise and describe perpendicular and parallel line pairs.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p3_perp_parallel"
    ],
    "summary": "Spot perpendicular lines meeting at 90° and parallel lines staying the exact same distance apart forever.",
    "conceptSteps": [
      "Perpendicular lines (⊥) meet at a right angle (90°), shown with a small corner square.",
      "Parallel lines (∥) stay the exact same distance apart and never meet, shown with matching arrowheads.",
      "On a square grid, lines that step the same vertical/horizontal gap stay parallel."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Set the dial to exactly 90° to form a perpendicular right angle.",
      "defaultA": 90,
      "defaultB": 180,
      "defaultC": 360,
      "unit": "°"
    },
    "workedExample": {
      "problem": "In a rectangle ABCD, how are AB and BC related? How are AB and DC related?",
      "steps": [
        {
          "title": "Adjacent sides",
          "expression": "AB ⊥ BC",
          "explanation": "Corners of a rectangle are 90° right angles."
        },
        {
          "title": "Opposite sides",
          "expression": "AB ∥ DC",
          "explanation": "Opposite sides stay equal distance apart."
        }
      ],
      "finalAnswer": "AB ⊥ BC and AB ∥ DC"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_pp_g1_v1",
      "variantFamilyId": "fam_p5f_perp_parallel_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_pp_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_pp_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_pp_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_pp_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_pp_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Window Frame Check",
      "setting": "Looking at a window or bookshelf",
      "steps": "Spot two vertical bars (parallel) and a shelf meeting the side frame (perpendicular)."
    },
    "commonMisconceptions": [
      {
        "code": "swapped_symbols",
        "title": "Confusing ⊥ and ∥",
        "remediation": "Connect ⊥ visually to a square corner and ∥ visually to twin train tracks."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_angles",
    "code": "P5F-GE-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Geometry 2.1–2.7, p. 47). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p5f_geo_2",
    "officialSyllabusRef": "P5 Foundation Geometry 2.1–2.7",
    "officialPdfPage": 47,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Angles: Naming, Measuring, Straight Line & Point",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Angles",
    "subtopic": "∠ABC/∠a notation, degrees, straight line (180°), point (360°), vertically opposite",
    "knowledgeComponents": [
      "∠ABC notation",
      "180° straight line",
      "360° at a point",
      "Vertically opposite angles"
    ],
    "skills": [
      "Identify angle vertex",
      "Calculate unknown angles"
    ],
    "observableCompetency": "Name angles accurately and calculate missing angles using 180°, 360°, and vertically opposite facts.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 11,
    "prerequisites": [
      "p3_angles_right"
    ],
    "summary": "Name angles with vertex notation, measure in degrees, and find unknown angles on a straight line, at a point, and vertically opposite.",
    "conceptSteps": [
      "In ∠ABC, the middle letter B is always the vertex (corner) of the angle.",
      "Angles on a straight line add to 180°; angles at a point add to 360°.",
      "Vertically opposite angles made by two crossing straight lines are equal."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Explore acute (<90°), right (90°), obtuse (90°–180°), straight (180°), and full turn (360°).",
      "defaultA": 60,
      "defaultB": 180,
      "defaultC": 360,
      "unit": "°"
    },
    "workedExample": {
      "problem": "Two angles on a straight line are 125° and ∠a. Find ∠a.",
      "steps": [
        {
          "title": "Straight line total",
          "expression": "125° + ∠a = 180°",
          "explanation": "Angles on a straight line sum to 180°."
        },
        {
          "title": "Subtract",
          "expression": "180° − 125° = 55°",
          "explanation": "Unknown angle found."
        }
      ],
      "finalAnswer": "55°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_ang_g1_v1",
      "variantFamilyId": "fam_p5f_angles_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_ang_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ang_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ang_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ang_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_ang_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Clock Hand Angles",
      "setting": "Analog wall clock",
      "steps": "Spot 3:00 (90°) and 6:00 (180°) and estimate whether other times show acute or obtuse angles."
    },
    "commonMisconceptions": [
      {
        "code": "first_letter_vertex",
        "title": "Misreading the vertex letter",
        "remediation": "Highlight the middle letter in colour whenever naming an angle."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_rect_square",
    "code": "P5F-GE-03",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Geometry 3.1–3.2, p. 47). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p5f_geo_3",
    "officialSyllabusRef": "P5 Foundation Geometry 3.1–3.2",
    "officialPdfPage": 47,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Rectangle & Square Side and Angle Properties",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Rectangle and Square",
    "subtopic": "Side/angle properties (excluding diagonals) and finding missing sides/angles",
    "knowledgeComponents": [
      "Rectangle properties",
      "Square properties",
      "Right-angle corners"
    ],
    "skills": [
      "Find missing side lengths",
      "Split 90° corner into two angles"
    ],
    "observableCompetency": "Apply side and angle properties of rectangles and squares (excluding diagonals).",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 8,
    "prerequisites": [
      "p5f_perp_parallel"
    ],
    "summary": "Use equal opposite/all sides and four 90° corners of rectangles and squares to find missing lengths and angles.",
    "conceptSteps": [
      "Rectangle: opposite sides are equal and parallel; all 4 corner angles are 90°.",
      "Square: all 4 sides are equal; opposite sides are parallel; all 4 corner angles are 90°.",
      "Every square is a special rectangle with all four sides equal."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Opposite sides of a rectangle match; all four sides of a square match.",
      "defaultA": 6,
      "defaultB": 4,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A line splits one corner of a rectangle into 35° and ∠b. Find ∠b.",
      "steps": [
        {
          "title": "Corner is 90°",
          "expression": "35° + ∠b = 90°",
          "explanation": "Every corner of a rectangle is a right angle."
        },
        {
          "title": "Subtract",
          "expression": "90° − 35° = 55°",
          "explanation": "Missing corner part found."
        }
      ],
      "finalAnswer": "55°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_rs_g1_v1",
      "variantFamilyId": "fam_p5f_rect_square_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_rs_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rs_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rs_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rs_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_rs_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Measure a Book Cover",
      "setting": "Study table with a ruler",
      "steps": "Measure the top and bottom edges of a notebook to confirm opposite sides match and check a corner with a card."
    },
    "commonMisconceptions": [
      {
        "code": "square_not_rect",
        "title": "Thinking a square cannot be a rectangle",
        "remediation": "Check the definition: opposite sides equal & parallel, 4 right angles — a square passes all rules!"
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p5f_tables_graphs",
    "code": "P5F-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P5 Foundation Statistics 1.1–1.2, p. 48). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Representation and Interpretation",
    "officialTopicId": "moe25_p5f_stat_1",
    "officialSyllabusRef": "P5 Foundation Statistics 1.1–1.2",
    "officialPdfPage": 48,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Reading Tables, Bar Graphs & Line Graphs",
    "level": "P5",
    "pathway": "Foundation",
    "strand": "Data Analysis",
    "topic": "Tables, Bar Graphs and Line Graphs",
    "subtopic": "Reading/interpreting data and completing a table from given data",
    "knowledgeComponents": [
      "Completing tables using totals",
      "Reading scaled bar/line graphs",
      "Finding differences and trends"
    ],
    "skills": [
      "Find missing entry in a table",
      "Compare values from graph descriptions"
    ],
    "observableCompetency": "Interpret data from tables, bar graphs, and line graphs and complete missing table values.",
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p3_bar_graphs"
    ],
    "summary": "Read values from tables, bar graphs, and line graphs, find totals and differences, and complete missing table cells.",
    "conceptSteps": [
      "Always read the title, axis labels, and scale interval before answering any graph question.",
      "In a table where a row/column total is given, subtract the known entries from the total to find the missing cell.",
      "Line graphs show change over time — compare heights of points to see increases and decreases."
    ],
    "visual": {
      "type": "bar_model",
      "caption": "Each section of a bar represents one category adding up to the whole total.",
      "defaultA": 2,
      "defaultB": 5,
      "defaultC": 10,
      "unit": "items"
    },
    "workedExample": {
      "problem": "A club has 40 members: 12 play chess, 15 play badminton, and the rest play table tennis. How many play table tennis?",
      "steps": [
        {
          "title": "Add known cells",
          "expression": "12 + 15 = 27",
          "explanation": "Sum the filled entries."
        },
        {
          "title": "Subtract from total",
          "expression": "40 − 27 = 13",
          "explanation": "Find the missing table entry."
        }
      ],
      "finalAnswer": "13 members"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p5f_tg_g1_v1",
      "variantFamilyId": "fam_p5f_tables_graphs_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p5f_tg_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tg_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tg_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tg_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p5f_tg_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Mini Fruit Survey",
      "setting": "Family dinner table",
      "steps": "Tally everyone’s favourite fruit into a simple 3-row table and add a Total row at the bottom."
    },
    "commonMisconceptions": [
      {
        "code": "ignored_axis_scale",
        "title": "Reading grid lines as 1 instead of checking the scale",
        "remediation": "Circle the axis step size (e.g. \"1 square = $10\") before reading any value."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6s_frac_division_ops",
    "code": "P6S-FR-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Standard Fractions 1.1–1.2, p. 43). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p6s_frac_1",
    "officialSyllabusRef": "P6 Standard Fractions 1.1–1.2",
    "officialPdfPage": 43,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Dividing Fractions (Keep–Change–Flip)",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Fractions & Decimals",
    "topic": "Four Operations",
    "subtopic": "Proper fraction ÷ whole number; whole/proper fraction ÷ proper fraction (without calculator)",
    "knowledgeComponents": [
      "Dividing proper fraction by whole number",
      "Reciprocal meaning",
      "Dividing by a proper fraction without calculator"
    ],
    "skills": [
      "Apply reciprocal multiplication accurately",
      "Cross-cancel and simplify fractions"
    ],
    "observableCompetency": "Divide whole numbers and proper fractions by whole numbers or proper fractions without a calculator.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "problem_interpretation"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p5s_frac_division"
    ],
    "summary": "Divide proper fractions by whole numbers and divide whole numbers or proper fractions by proper fractions without a calculator.",
    "conceptSteps": [
      "Dividing by a whole number n is the same as multiplying by 1/n: (a/b) ÷ n = (a/b) × (1/n).",
      "Dividing by a fraction c/d asks \"how many c/d fit inside?\" and equals multiplying by its reciprocal d/c.",
      "Cancel common factors diagonally before multiplying, and always simplify the final answer."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Count how many smaller fractional pieces fit inside the starting bar.",
      "defaultA": 3,
      "defaultB": 4,
      "defaultC": 8,
      "unit": "whole"
    },
    "workedExample": {
      "problem": "Without a calculator, evaluate 3/4 ÷ 3/8.",
      "steps": [
        {
          "title": "Multiply by reciprocal",
          "expression": "3/4 × 8/3",
          "explanation": "Flip the divisor 3/8 to 8/3."
        },
        {
          "title": "Cross-cancel",
          "expression": "3 cancels 3; 8 ÷ 4 = 2",
          "explanation": "Leaves 2/1."
        }
      ],
      "finalAnswer": "2"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_fdiv_g1_v1",
      "variantFamilyId": "fam_p6s_frac_division_ops_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_fdiv_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_fdiv_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_fdiv_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_fdiv_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_fdiv_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Measuring Cup Fractions",
      "setting": "Kitchen baking or cooking",
      "steps": "Fill a 1/2-cup or 1/3-cup scoop to see how many scoops make 2 full cups."
    },
    "commonMisconceptions": [
      {
        "code": "flips_first_fraction",
        "title": "Flipping the dividend instead of the divisor",
        "remediation": "Say aloud: \"Keep the amount I start with, flip the piece size I divide by.\""
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6s_circles_area_circ",
    "code": "P6S-AV-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Standard Area and Volume 1.1–1.3, p. 44). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p6s_av_1",
    "officialSyllabusRef": "P6 Standard Area and Volume 1.1–1.3",
    "officialPdfPage": 44,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Area & Circumference of Circles, Semicircles & Quarter Circles",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Area and Circumference of Circle",
    "subtopic": "Circle, semicircle, quarter circle, and composite figures (using π = 22/7)",
    "knowledgeComponents": [
      "Radius and diameter link",
      "Circumference πd / 2πr",
      "Area πr²",
      "Semicircle/quarter-circle perimeter includes straight edges"
    ],
    "skills": [
      "Apply circle formulas accurately",
      "Compute area and perimeter of composite figures"
    ],
    "observableCompetency": "Find area and perimeter of circles, semicircles, quarter circles, and composite shapes.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "multi_step_problem_solving"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 14,
    "prerequisites": [
      "p4_area_perim_composite"
    ],
    "summary": "Compute circumference (πd or 2πr) and area (πr²) of circles, semicircles, quarter circles, and composite figures.",
    "conceptSteps": [
      "Diameter d = 2 × radius r. Circumference C = π × d = 2 × π × r. Area A = π × r × r.",
      "For the PERIMETER of a semicircle or quarter circle, ALWAYS add the straight edges (diameter or two radii) to the curved arc!",
      "Take π = 22/7 whenever the radius or diameter is a multiple of 7 so calculations cancel cleanly."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Full circle = 360°, semicircle = 180° (half), quarter circle = 90° (quarter).",
      "defaultA": 90,
      "defaultB": 180,
      "defaultC": 360,
      "unit": "°"
    },
    "workedExample": {
      "problem": "Find the perimeter of a semicircle of diameter 14 cm. (Take π = 22/7.)",
      "steps": [
        {
          "title": "Curved arc",
          "expression": "1/2 × 22/7 × 14 = 22 cm",
          "explanation": "Half of full circumference."
        },
        {
          "title": "Add straight diameter",
          "expression": "22 + 14 = 36 cm",
          "explanation": "Perimeter encloses the entire shape."
        }
      ],
      "finalAnswer": "36 cm"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_cir_g1_v1",
      "variantFamilyId": "fam_p6s_circles_area_circ_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_cir_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cir_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cir_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cir_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cir_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Measure a Plate",
      "setting": "Dining table with measuring tape",
      "steps": "Measure across a round plate (diameter), halve it for the radius, and estimate its distance around using 3 × d."
    },
    "commonMisconceptions": [
      {
        "code": "forgot_straight_edge",
        "title": "Forgetting the straight diameter/radii in semicircle perimeter",
        "remediation": "Trace your finger all the way around the closed boundary and count curved + straight pieces."
      },
      {
        "code": "used_diameter_as_radius",
        "title": "Plugging diameter directly into πr²",
        "remediation": "Always write r = ___ and d = ___ at the start of every circle question."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6s_volume_roots",
    "code": "P6S-AV-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Standard Area and Volume 2.1–2.5, p. 44). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p6s_av_2",
    "officialSyllabusRef": "P6 Standard Area and Volume 2.1–2.5",
    "officialPdfPage": 44,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Volume: Missing Dimension, Face Area, √ & ³√",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Volume of Cube and Cuboid",
    "subtopic": "Finding missing edge/height/base area given volume; square root √ and cube root ³√",
    "knowledgeComponents": [
      "Missing dimension = V ÷ (other dims)",
      "Height = V ÷ base area",
      "Square root √",
      "Cube root ³√"
    ],
    "skills": [
      "Find missing cuboid edge or height",
      "Evaluate small perfect squares and cubes"
    ],
    "observableCompetency": "Find missing dimensions, face areas, and cube edges using division, √, and ³√.",
    "slpDimensions": [
      "procedural_fluency",
      "logical_reasoning",
      "multi_step_problem_solving"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 12,
    "prerequisites": [
      "p5s_volume_cuboid"
    ],
    "summary": "Reverse the volume formula to find missing dimensions, base area, or cube edge lengths using square roots (√) and cube roots (³√).",
    "conceptSteps": [
      "Height = Volume ÷ Base Area (or Volume ÷ (Length × Breadth)).",
      "If a square face has area A, its side length is √A. If a cube has volume V, its edge is ³√V.",
      "Check your root by multiplying back: e.g., 4 × 4 × 4 = 64, so ³√64 = 4."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Volume ÷ height gives the area of the base layer; √ of a square base gives one edge.",
      "defaultA": 6,
      "defaultB": 6,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A cuboid has volume 360 cm³ and a square base of area 36 cm². Find its height and base edge.",
      "steps": [
        {
          "title": "Find height",
          "expression": "360 ÷ 36 = 10 cm",
          "explanation": "Height = Volume ÷ Base Area."
        },
        {
          "title": "Find base edge",
          "expression": "√36 = 6 cm",
          "explanation": "6 × 6 = 36."
        }
      ],
      "finalAnswer": "height = 10 cm, edge = 6 cm"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_vr_g1_v1",
      "variantFamilyId": "fam_p6s_volume_roots_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_vr_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_vr_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_vr_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_vr_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_vr_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Cube Number Guessing Game",
      "setting": "Car ride or dinner table",
      "steps": "Call out 8, 27, 64, 125, 216 and race to name the edge length of the matching cube."
    },
    "commonMisconceptions": [
      {
        "code": "dividing_by_3_for_cuberoot",
        "title": "Dividing by 3 instead of finding ³√",
        "remediation": "Always test by cubing your answer (e × e × e) to verify it matches the volume."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6s_composite_quad_angles",
    "code": "P6S-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Standard Geometry 1.1, p. 44). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p6s_geo_1",
    "officialSyllabusRef": "P6 Standard Geometry 1.1",
    "officialPdfPage": 44,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Composite Figures: Unknown Angles in Special Quadrilaterals",
    "level": "P6",
    "pathway": "Standard",
    "strand": "Measurement & Geometry",
    "topic": "Special Quadrilaterals",
    "subtopic": "Composite unknown angles involving square, rectangle, triangle, parallelogram, rhombus, and trapezium",
    "knowledgeComponents": [
      "Chaining shape properties",
      "Bridge angles across composite shapes",
      "Isosceles triangles from shared equal sides"
    ],
    "skills": [
      "Decompose composite geometry figures",
      "Justify multi-step angle calculations"
    ],
    "observableCompetency": "Calculate unknown angles in composite figures combining special quadrilaterals and triangles.",
    "slpDimensions": [
      "multi_step_problem_solving",
      "logical_reasoning",
      "transfer_of_learning"
    ],
    "difficultyVector": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 3,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "estimatedMinutes": 13,
    "prerequisites": [
      "p5s_triangle_angles",
      "p5s_quadrilaterals"
    ],
    "summary": "Combine properties of squares, rectangles, triangles, parallelograms, rhombuses, and trapeziums to find unknown angles in composite figures.",
    "conceptSteps": [
      "Mark every known property right on the diagram: right angles (90°), equal side ticks, parallel arrows, and equilateral corners (60°).",
      "Look for bridge angles linking two shapes: straight line (180°), around a point (360°), or vertically opposite.",
      "Solve step by step, writing down the geometric reason for each angle you find."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "Bridge known corner angles across straight lines (180°) or full points (360°).",
      "defaultA": 150,
      "defaultB": 180,
      "defaultC": 360,
      "unit": "°"
    },
    "workedExample": {
      "problem": "A square ABCD shares side CD with an equilateral triangle CDE outside the square. Find reflex angle ∠ADE or interior ∠ADE.",
      "steps": [
        {
          "title": "Square corner",
          "expression": "∠ADC = 90°",
          "explanation": "All corners of a square are 90°."
        },
        {
          "title": "Equilateral corner",
          "expression": "∠CDE = 60°",
          "explanation": "All angles in an equilateral triangle are 60°."
        },
        {
          "title": "Add adjacent angles",
          "expression": "∠ADE = 90° + 60° = 150°",
          "explanation": "Combine across shared side CD."
        }
      ],
      "finalAnswer": "150°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6s_cq_g1_v1",
      "variantFamilyId": "fam_p6s_composite_quad_angles_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6s_cq_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cq_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cq_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cq_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6s_cq_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Tangram Angle Check",
      "setting": "Paper tangram or cut-out shapes",
      "steps": "Place a square next to a triangle edge-to-edge and add the two corner angles that touch."
    },
    "commonMisconceptions": [
      {
        "code": "missed_shared_equal_side",
        "title": "Overlooking equal sides shared by two shapes",
        "remediation": "Put matching tick marks on every equal side immediately before calculating any angle."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_frac_division",
    "code": "P6F-FR-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Fractions 1.1–1.2, p. 49). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p6f_frac_1",
    "officialSyllabusRef": "P6 Foundation Fractions 1.1–1.2",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Fractions as Division & Converting to Decimals",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Fraction and Division",
    "subtopic": "Dividing a whole number by a whole number as a fraction; expressing fractions as decimals",
    "knowledgeComponents": [
      "a ÷ b = a/b",
      "Converting common fractions to decimals"
    ],
    "skills": [
      "Write division as fraction",
      "Convert fractions to exact decimals"
    ],
    "observableCompetency": "Express whole-number division as fractions and convert fractions to decimals.",
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 9,
    "prerequisites": [
      "p5f_mixed_improper"
    ],
    "summary": "Write whole-number division as a fraction (a ÷ b = a/b) and convert simple fractions into decimals.",
    "conceptSteps": [
      "Sharing a items among b people gives a ÷ b = a/b.",
      "To convert a fraction to a decimal, scale the denominator to 10 or 100 (or divide top by bottom)."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Sharing 1 whole into 4 equal parts gives 1/4 = 0.25.",
      "defaultA": 1,
      "defaultB": 4,
      "defaultC": 8,
      "unit": "wholes"
    },
    "workedExample": {
      "problem": "Express 3 ÷ 5 as a fraction and a decimal.",
      "steps": [
        {
          "title": "Write as fraction",
          "expression": "3 ÷ 5 = 3/5",
          "explanation": "Dividend on top, divisor on bottom."
        },
        {
          "title": "Make tenths",
          "expression": "3/5 = 6/10 = 0.6",
          "explanation": "Multiply top and bottom by 2."
        }
      ],
      "finalAnswer": "3/5 = 0.6"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_fd_g1_v1",
      "variantFamilyId": "fam_p6f_frac_division_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_fd_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_fd_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_fd_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p6f_fd_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p6f_fd_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Sharing Toast",
      "setting": "Breakfast table",
      "steps": "Ask how much toast each person gets when 3 slices are shared between 2 people, as a fraction and decimal."
    },
    "commonMisconceptions": [
      {
        "code": "swapped_top_bottom",
        "title": "Writing divisor on top",
        "remediation": "Always read \"___ shared among ___\" — first number goes on top."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_frac_ops",
    "code": "P6F-FR-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Fractions 2.1–2.2, p. 49). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "officialTopicId": "moe25_p6f_frac_2",
    "officialSyllabusRef": "P6 Foundation Fractions 2.1–2.2",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Dividing Simple Fractions",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Four Operations",
    "subtopic": "Dividing a proper fraction by a whole number; whole/proper fraction by a proper fraction",
    "knowledgeComponents": [
      "Proper fraction ÷ whole",
      "Whole ÷ unit fraction",
      "Simple fraction ÷ fraction"
    ],
    "skills": [
      "Use Keep-Change-Flip safely",
      "Simplify final answers"
    ],
    "observableCompetency": "Compute Foundation fraction divisions accurately.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p6f_frac_division"
    ],
    "summary": "Divide simple proper fractions by whole numbers and whole/proper fractions by proper fractions using visual models and reciprocals.",
    "conceptSteps": [
      "Dividing by a whole number n = multiplying by 1/n.",
      "Dividing by a fraction = keeping the first number and multiplying by the flipped second fraction."
    ],
    "visual": {
      "type": "fraction_strips",
      "caption": "Count how many smaller unit pieces fit inside the whole bar.",
      "defaultA": 1,
      "defaultB": 2,
      "defaultC": 4,
      "unit": "whole"
    },
    "workedExample": {
      "problem": "Find 3 ÷ 1/2.",
      "steps": [
        {
          "title": "Keep–Change–Flip",
          "expression": "3 ÷ 1/2 = 3 × 2/1",
          "explanation": "Keep 3, change ÷ to ×, and flip 1/2 to 2/1."
        },
        {
          "title": "Multiply",
          "expression": "3 × 2 = 6",
          "explanation": "Each whole contains 2 halves, so 3 wholes contain 6 halves."
        }
      ],
      "finalAnswer": "6"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_fo_g1_v1",
      "variantFamilyId": "fam_p6f_frac_ops_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_fo_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_fo_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p6f_fo_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_fo_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p6f_fo_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Half-Cup Scoops",
      "setting": "Kitchen baking",
      "steps": "Use a 1/2-cup scoop to fill a bowl with 3 cups of water and count the scoops (6!)."
    },
    "commonMisconceptions": [
      {
        "code": "dividing_denom",
        "title": "Multiplying whole × numerator instead of denominator",
        "remediation": "Always write the whole number as n/1, flip it to 1/n, then multiply."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_dec_mult_div",
    "code": "P6F-DE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Decimals 1.1–1.3, p. 49). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Decimals",
    "officialTopicId": "moe25_p6f_dec_1",
    "officialSyllabusRef": "P6 Foundation Decimals 1.1–1.3",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Multiplying & Dividing Decimals & Rounding",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Fractions & Decimals",
    "topic": "Multiplication and Division",
    "subtopic": "×/÷ decimals, whole ÷ whole as decimal (no calculator), and rounding answers",
    "knowledgeComponents": [
      "Decimal × whole",
      "Decimal ÷ whole",
      "Rounding quotients"
    ],
    "skills": [
      "Place decimal point accurately",
      "Round decimal answers"
    ],
    "observableCompetency": "Multiply and divide decimals and round answers to the specified degree of accuracy.",
    "slpDimensions": [
      "procedural_fluency",
      "self_monitoring"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_dec_ops"
    ],
    "summary": "Multiply and divide decimals cleanly, express whole ÷ whole as a decimal, and round answers to the requested accuracy.",
    "conceptSteps": [
      "When multiplying a decimal by a whole number, multiply normally then place the decimal point back.",
      "When dividing a decimal by a whole number, line the answer’s decimal point directly above the dividend’s point.",
      "To round to 1 d.p., check the hundredths digit (5+ rounds up)."
    ],
    "visual": {
      "type": "place_value",
      "caption": "Keep the decimal point aligned carefully across every place-value column.",
      "defaultA": 1,
      "defaultB": 2,
      "defaultC": 5,
      "unit": "decimals"
    },
    "workedExample": {
      "problem": "Find 1.25 × 4 and 4.8 ÷ 4.",
      "steps": [
        {
          "title": "Multiply",
          "expression": "125 × 4 = 500 → 5.00 = 5",
          "explanation": "Place 2 decimal places back."
        },
        {
          "title": "Divide",
          "expression": "4.8 ÷ 4 = 1.2",
          "explanation": "4 ÷ 4 = 1; 0.8 ÷ 4 = 0.2."
        }
      ],
      "finalAnswer": "5; 1.2"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_dmd_g1_v1",
      "variantFamilyId": "fam_p6f_dec_mult_div_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_dmd_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_dmd_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_dmd_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_dmd_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      },
      {
        "questionId": "p6f_dmd_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Splitting a Bill",
      "setting": "Cafe or hawker drink stall",
      "steps": "Split a $4.80 or $6.40 pack equally by 2 or 4 in your head to practise decimal division."
    },
    "commonMisconceptions": [
      {
        "code": "dropped_point_mult",
        "title": "Forgetting to restore decimal places",
        "remediation": "Always estimate first (e.g. 1.5 × 4 ≈ 6) to verify where the decimal point belongs."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_area_triangle",
    "code": "P6F-AV-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Area and Volume 1.1–1.3, p. 49). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p6f_av_1",
    "officialSyllabusRef": "P6 Foundation Area and Volume 1.1–1.3",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Area of a Triangle (½ × Base × Height)",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Area of Triangle",
    "subtopic": "Identifying base & perpendicular height, triangle area, and composite sq/rect/tri",
    "knowledgeComponents": [
      "Perpendicular base-height pair",
      "½ × base × height formula",
      "Composite square/rectangle + triangle"
    ],
    "skills": [
      "Compute triangle area",
      "Combine areas of simple composite figures"
    ],
    "observableCompetency": "Find areas of triangles and simple composite figures made of squares, rectangles, and triangles.",
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_perimeter_area_simple"
    ],
    "summary": "Identify the perpendicular base and height pair, apply Area = ½ × b × h, and solve simple composite figures.",
    "conceptSteps": [
      "A triangle fills exactly half of the rectangle sharing the same base and height.",
      "Area of triangle = 1/2 × base × height.",
      "The height MUST meet the base at a 90° right angle (perpendicular)."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Cut the rectangle diagonally — each triangle takes up exactly half its area!",
      "defaultA": 6,
      "defaultB": 4,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A triangle has base 8 cm and perpendicular height 5 cm. Find its area.",
      "steps": [
        {
          "title": "Multiply base × height",
          "expression": "8 × 5 = 40",
          "explanation": "Rectangle area."
        },
        {
          "title": "Take half",
          "expression": "40 ÷ 2 = 20 cm²",
          "explanation": "Triangle is half the rectangle."
        }
      ],
      "finalAnswer": "20 cm²"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_at_g1_v1",
      "variantFamilyId": "fam_p6f_area_triangle_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_at_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_at_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_at_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_at_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_at_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Sandwich Cut",
      "setting": "Lunch preparation",
      "steps": "Cut a square sandwich diagonally to show both triangles together equal the whole square."
    },
    "commonMisconceptions": [
      {
        "code": "forgot_half_triangle",
        "title": "Forgetting to multiply by 1/2",
        "remediation": "Always draw the matching rectangle around the triangle to remember a triangle is HALF."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_volume_tank",
    "code": "P6F-AV-02",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Area and Volume 2.1–2.3, p. 49). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "officialTopicId": "moe25_p6f_av_2",
    "officialSyllabusRef": "P6 Foundation Area and Volume 2.1–2.3",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Volume of Cube, Cuboid & Water Tanks",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Volume of cube and cuboid",
    "subtopic": "V = L × B × H, water in rectangular tanks, and ℓ/ml ↔ cm³",
    "knowledgeComponents": [
      "V = L × B × H",
      "Cube volume",
      "1 cm³ = 1 ml and 1 000 cm³ = 1 ℓ"
    ],
    "skills": [
      "Compute cube/cuboid volumes",
      "Convert cm³ to litres/ml"
    ],
    "observableCompetency": "Find volume of cubes, cuboids, and water in rectangular tanks.",
    "slpDimensions": [
      "procedural_fluency",
      "conceptual_understanding"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_volume_units"
    ],
    "summary": "Calculate the volume of cubes, cuboids, and water in rectangular tanks using 1 ml = 1 cm³ and 1 ℓ = 1000 cm³.",
    "conceptSteps": [
      "Volume of a cuboid = Length × Breadth × Height.",
      "Volume of a cube = Edge × Edge × Edge.",
      "1 cm³ = 1 ml, and 1 000 cm³ = 1 ℓ."
    ],
    "visual": {
      "type": "area_grid",
      "caption": "Base area (L × B) multiplied by height (H) gives total volume.",
      "defaultA": 5,
      "defaultB": 4,
      "defaultC": 3,
      "unit": "cm"
    },
    "workedExample": {
      "problem": "A tank 10 cm by 10 cm has water 5 cm high. How many ml of water are inside?",
      "steps": [
        {
          "title": "Find volume in cm³",
          "expression": "10 × 10 × 5 = 500 cm³",
          "explanation": "Use water height 5 cm."
        },
        {
          "title": "Convert to ml",
          "expression": "500 cm³ = 500 ml",
          "explanation": "1 cm³ = 1 ml."
        }
      ],
      "finalAnswer": "500 ml"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_vt_g1_v1",
      "variantFamilyId": "fam_p6f_volume_tank_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_vt_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_vt_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_vt_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_vt_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_vt_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Water Bottle Capacity",
      "setting": "Kitchen sink or sports bottle",
      "steps": "Check a 500 ml bottle and note it takes 500 cm³ of space (half a litre)."
    },
    "commonMisconceptions": [
      {
        "code": "confuse_ml_l",
        "title": "Dividing by 100 instead of 1000",
        "remediation": "Connect milli- directly to 1 000 (just like kg ↔ g and km ↔ m)."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_rect_sq_tri",
    "code": "P6F-GE-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Geometry 1.1–1.3, p. 49). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "officialTopicId": "moe25_p6f_geo_1",
    "officialSyllabusRef": "P6 Foundation Geometry 1.1–1.3",
    "officialPdfPage": 49,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Triangles & Composite Figures with Squares and Rectangles",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Measurement & Geometry",
    "topic": "Rectangle, square and triangle",
    "subtopic": "Isosceles/equilateral/right triangles, 180° angle sum, and composite unknown angles",
    "knowledgeComponents": [
      "Triangle angle sum = 180°",
      "Triangle classification properties",
      "Composite 90° + triangle angles"
    ],
    "skills": [
      "Find missing angles in triangles",
      "Combine shape corner angles"
    ],
    "observableCompetency": "Find unknown angles in triangles and simple composite figures with squares and rectangles.",
    "slpDimensions": [
      "logical_reasoning",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 11,
    "prerequisites": [
      "p5f_rect_square",
      "p5f_angles"
    ],
    "summary": "Apply triangle properties (isosceles, equilateral, right-angled) and the 180° angle sum with squares and rectangles.",
    "conceptSteps": [
      "The three angles of any triangle add up to 180°.",
      "Equilateral: three 60° angles. Isosceles: two equal base angles. Right-angled: one 90° angle.",
      "Combine with 90° corners of squares/rectangles to solve composite angle puzzles."
    ],
    "visual": {
      "type": "angle_dial",
      "caption": "All three angles of a triangle always fit on one straight 180° line.",
      "defaultA": 60,
      "defaultB": 120,
      "defaultC": 180,
      "unit": "°"
    },
    "workedExample": {
      "problem": "A triangle has angles 50° and 70°. Find the third angle.",
      "steps": [
        {
          "title": "Add known angles",
          "expression": "50° + 70° = 120°",
          "explanation": "Sum the two given angles."
        },
        {
          "title": "Subtract from 180°",
          "expression": "180° − 120° = 60°",
          "explanation": "Triangle angle sum."
        }
      ],
      "finalAnswer": "60°"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_rst_g1_v1",
      "variantFamilyId": "fam_p6f_rect_sq_tri_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_rst_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_rst_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_rst_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_rst_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_rst_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "quarantined_hint_leak",
        "isActive": false,
        "requiresHumanReview": true
      }
    ],
    "parentHomeActivity": {
      "title": "Corner Sum Check",
      "setting": "Paper and coloured markers",
      "steps": "Draw any triangle, colour its 3 corners, tear them off, and arrange them along a ruler to see the straight 180° line."
    },
    "commonMisconceptions": [
      {
        "code": "sum_360_triangle",
        "title": "Using 360° instead of 180° for a triangle",
        "remediation": "360° is for a full point or quadrilateral; a triangle always totals 180°."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  },
  {
    "id": "p6f_pie_charts",
    "code": "P6F-ST-01",
    "version": "1.0",
    "sourceId": "src_moe_math_2021_oct2025",
    "sourceMappingNote": "Original instructional package mapped to Oct 2025 MOE Primary Mathematics Syllabus (P6 Foundation Statistics 1.1, p. 50). Not MOE-endorsed; pending qualified educator review.",
    "moeStrand": "Statistics",
    "moeSubStrand": "Data Representation and Interpretation",
    "officialTopicId": "moe25_p6f_stat_1",
    "officialSyllabusRef": "P6 Foundation Statistics 1.1",
    "officialPdfPage": 50,
    "contentOrigin": "official_syllabus_mapped",
    "title": "Reading & Interpreting Pie Charts",
    "level": "P6",
    "pathway": "Foundation",
    "strand": "Data Analysis",
    "topic": "Pie Charts",
    "subtopic": "Reading and interpreting whole, fraction, and percentage slices of pie charts",
    "knowledgeComponents": [
      "Full pie = 1 whole = 100%",
      "Half/quarter benchmark slices",
      "Finding a missing sector"
    ],
    "skills": [
      "Find missing slice value",
      "Calculate slice quantity from fraction or percentage"
    ],
    "observableCompetency": "Read and interpret data presented in pie charts using whole, fraction, and percentage relationships.",
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "procedural_fluency"
    ],
    "difficultyVector": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "estimatedMinutes": 10,
    "prerequisites": [
      "p5f_tables_graphs"
    ],
    "summary": "Interpret pie charts showing a whole total split into fractional, percentage, or numeric sectors.",
    "conceptSteps": [
      "A full pie chart represents the WHOLE total (1 whole or 100%).",
      "Half a circle = 1/2 = 50%; a quarter circle (right-angle mark) = 1/4 = 25%.",
      "All sector values (or fractions, or percentages) must add up to the full whole."
    ],
    "visual": {
      "type": "percent_grid",
      "caption": "All slices of a pie chart add up to 100% — spot 50% (half) and 25% (quarter) benchmarks.",
      "defaultA": 25,
      "defaultB": 100,
      "unit": "items"
    },
    "workedExample": {
      "problem": "A pie chart shows 40 pets: 1/2 are dogs, 1/4 are cats, and the rest are birds. How many birds are there?",
      "steps": [
        {
          "title": "Find dogs & cats",
          "expression": "Dogs = 20; Cats = 10",
          "explanation": "1/2 of 40 = 20; 1/4 of 40 = 10."
        },
        {
          "title": "Remaining slice",
          "expression": "40 − 20 − 10 = 10 birds",
          "explanation": "All slices sum to 40."
        }
      ],
      "finalAnswer": "10 birds"
    },
    "guidedItems": [],
    "independentItems": [],
    "completenessFlags": {
      "hasConceptSteps": true,
      "hasWorkedExampleSteps": true,
      "hasVisual": true,
      "hasMisconceptions": true,
      "hasGuidedItems": true,
      "hasIndependentItems": true,
      "hasTransferItem": true,
      "hasRetentionItem": true,
      "hasL0ToL4Hints": true,
      "hasEvaluatorConfigured": true
    },
    "sampleTaskMeta": {
      "taskVersionId": "p6f_pc_g1_v1",
      "variantFamilyId": "fam_p6f_pie_charts_guided_practice",
      "evaluatorVersion": "1.0"
    },
    "editorialSafetySummary": [
      {
        "questionId": "p6f_pc_g1",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_pc_g2",
        "purpose": "guided_practice",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_pc_i1",
        "purpose": "independent_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_pc_t1",
        "purpose": "transfer",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      },
      {
        "questionId": "p6f_pc_r1",
        "purpose": "retention_check",
        "publicationStatus": "unpublished_draft",
        "quarantineStatus": "none",
        "isActive": true,
        "requiresHumanReview": false
      }
    ],
    "parentHomeActivity": {
      "title": "Pizza Slice Fractions",
      "setting": "Pizza or pie dinner",
      "steps": "Split a round pizza into 4 quarters (25% each) and 2 halves (50% each) to discuss slice shares."
    },
    "commonMisconceptions": [
      {
        "code": "slice_is_not_100",
        "title": "Forgetting percentages must add to 100%",
        "remediation": "Write \"Total = 100%\" at the top of the pie chart before filling missing slices."
      }
    ],
    "initialReviewStatus": "in_review",
    "authorId": "platform_curriculum_author"
  }
];

export const PUBLIC_STUDENT_SAFE_QUESTIONS: PublicQuestionRecord[] = [
  {
    "questionId": "p1_nb_g1",
    "legacyItemId": "p1_nb_g1",
    "taskVersionId": "p1_nb_g1_v1.0",
    "variantFamilyId": "fam_p1_number_bonds_10_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p1_number_bonds_10",
    "objectiveCode": "P1-WN-01",
    "objectiveTitle": "Number Bonds to 10",
    "officialTopicId": "moe25_p1_wn_2",
    "officialSyllabusRef": "P1 Whole Numbers 2.1, 2.3, 2.7 (within 20)",
    "officialPdfPage": 31,
    "cohort": "P1",
    "subject": "Mathematics",
    "level": "P1",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Addition & Subtraction Within 10",
    "subtopic": "Part–whole number bonds",
    "stem": "Which number pairs with 4 to make 10?",
    "contextLabel": "Part–whole reasoning",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "5"
      },
      {
        "id": "b",
        "label": "6"
      },
      {
        "id": "c",
        "label": "14"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Check which number is the whole and which part you already know.",
      "L1": "Pairs that make 10 fill an entire ten-frame with no empty spaces left.",
      "L2": "Count up calmly from the known part until you reach the whole.",
      "L3": "Picture the equation: known part + [ ___ ] = whole."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.11,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "knowledge_retrieval",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original ten-frame / number-bond teaching strategy mapped to P1 Addition & Subtraction.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p1-number-bonds",
    "difficultyLevel": 1
  },
  {
    "questionId": "p1_nb_i1",
    "legacyItemId": "p1_nb_i1",
    "taskVersionId": "p1_nb_i1_v1.0",
    "variantFamilyId": "fam_p1_number_bonds_10_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p1_number_bonds_10",
    "objectiveCode": "P1-WN-01",
    "objectiveTitle": "Number Bonds to 10",
    "officialTopicId": "moe25_p1_wn_2",
    "officialSyllabusRef": "P1 Whole Numbers 2.1, 2.3, 2.7 (within 20)",
    "officialPdfPage": 31,
    "cohort": "P1",
    "subject": "Mathematics",
    "level": "P1",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Addition & Subtraction Within 10",
    "subtopic": "Part–whole number bonds",
    "stem": "There are 10 buns on a tray. 8 are pandan buns and the rest are red bean buns. How many red bean buns are there?",
    "contextLabel": "Independent check",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "2"
      },
      {
        "id": "b",
        "label": "3"
      },
      {
        "id": "c",
        "label": "18"
      }
    ],
    "unitLabel": "buns",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Remember to read whether the question asks for a part or the whole.",
      "L1": "The tray holds the whole amount; the pandan buns are one part.",
      "L2": "Subtract the known part from the whole tray.",
      "L3": "Set it up as: total buns − pandan buns = [ ___ ]."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.11,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "knowledge_retrieval",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original ten-frame / number-bond teaching strategy mapped to P1 Addition & Subtraction.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p1-number-bonds",
    "difficultyLevel": 1
  },
  {
    "questionId": "p1_number_bonds_10_retention_1",
    "legacyItemId": "p1_number_bonds_10_retention_1",
    "taskVersionId": "p1_number_bonds_10_retention_1_v1.0",
    "variantFamilyId": "fam_p1_number_bonds_10_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p1_number_bonds_10",
    "objectiveCode": "P1-WN-01",
    "objectiveTitle": "Number Bonds to 10",
    "officialTopicId": "moe25_p1_wn_2",
    "officialSyllabusRef": "P1 Whole Numbers 2.1, 2.3, 2.7 (within 20)",
    "officialPdfPage": 31,
    "cohort": "P1",
    "subject": "Mathematics",
    "level": "P1",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Addition & Subtraction Within 10",
    "subtopic": "Part–whole number bonds",
    "stem": "What number pairs with 9 to make 10?",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.33,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "knowledge_retrieval",
      "representation_skills",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Addition & Subtraction Within 10 retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original ten-frame / number-bond teaching strategy mapped to P1 Addition & Subtraction.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p1-number-bonds",
    "difficultyLevel": 2
  },
  {
    "questionId": "p1_number_bonds_10_transfer_1",
    "legacyItemId": "p1_number_bonds_10_transfer_1",
    "taskVersionId": "p1_number_bonds_10_transfer_1_v1.0",
    "variantFamilyId": "fam_p1_number_bonds_10_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p1_number_bonds_10",
    "objectiveCode": "P1-WN-01",
    "objectiveTitle": "Number Bonds to 10",
    "officialTopicId": "moe25_p1_wn_2",
    "officialSyllabusRef": "P1 Whole Numbers 2.1, 2.3, 2.7 (within 20)",
    "officialPdfPage": 31,
    "cohort": "P1",
    "subject": "Mathematics",
    "level": "P1",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Addition & Subtraction Within 10",
    "subtopic": "Part–whole number bonds",
    "stem": "A bookmark strip has 10 circles. 3 circles are painted teal and the rest are plain. How many circles are plain?",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "circles",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 1,
      "representation": 1,
      "contextFamiliarity": 2,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.56,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "knowledge_retrieval",
      "representation_skills",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Addition & Subtraction Within 10 — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original ten-frame / number-bond teaching strategy mapped to P1 Addition & Subtraction.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p1-number-bonds",
    "difficultyLevel": 3
  },
  {
    "questionId": "p2_frac_g1",
    "legacyItemId": "p2_frac_g1",
    "taskVersionId": "p2_frac_g1_v1.0",
    "variantFamilyId": "fam_p2_fraction_parts_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_fraction_parts",
    "objectiveCode": "P2-FD-01",
    "objectiveTitle": "Equal Parts of a Whole",
    "officialTopicId": "moe25_p2_frac_1",
    "officialSyllabusRef": "P2 Fractions 1.1–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions of a Whole",
    "subtopic": "Equal parts & unit fractions",
    "stem": "Which fraction is greater: 1/3 or 1/6?",
    "contextLabel": "Unit fraction comparison",
    "format": "single_choice",
    "optionsPublic": [
      {
        "id": "a",
        "label": "1/3"
      },
      {
        "id": "b",
        "label": "1/6"
      },
      {
        "id": "c",
        "label": "They are equal"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Imagine two identical waffles of the exact same size.",
      "L1": "Sharing the same whole among more people makes each single piece smaller.",
      "L2": "Compare the denominators carefully when the numerators match.",
      "L3": "Fewer equal slices means a [ larger / smaller ] slice size."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.56,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "problem_interpretation"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-fraction-whole",
    "difficultyLevel": 3
  },
  {
    "questionId": "p2_frac_i1",
    "legacyItemId": "p2_frac_i1",
    "taskVersionId": "p2_frac_i1_v1.0",
    "variantFamilyId": "fam_p2_fraction_parts_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_fraction_parts",
    "objectiveCode": "P2-FD-01",
    "objectiveTitle": "Equal Parts of a Whole",
    "officialTopicId": "moe25_p2_frac_1",
    "officialSyllabusRef": "P2 Fractions 1.1–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions of a Whole",
    "subtopic": "Equal parts & unit fractions",
    "stem": "A ribbon is divided into 5 equal pieces. Lin uses 2 pieces. What fraction of the ribbon is left?",
    "contextLabel": "Independent check",
    "format": "fraction_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "2/5"
      },
      {
        "id": "b",
        "label": "3/5"
      },
      {
        "id": "c",
        "label": "3/2"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/5",
    "hintsSafe": {
      "L0": "Check whether the prompt asks for the ribbon used or the ribbon left.",
      "L1": "The denominator stays the total equal parts in the whole ribbon.",
      "L2": "Subtract the used pieces from the total pieces to find the numerator.",
      "L3": "Remaining fraction = [ ___ ] / total pieces."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.56,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "problem_interpretation"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-fraction-whole",
    "difficultyLevel": 3
  },
  {
    "questionId": "p2_fraction_parts_retention_1",
    "legacyItemId": "p2_fraction_parts_retention_1",
    "taskVersionId": "p2_fraction_parts_retention_1_v1.0",
    "variantFamilyId": "fam_p2_fraction_parts_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_fraction_parts",
    "objectiveCode": "P2-FD-01",
    "objectiveTitle": "Equal Parts of a Whole",
    "officialTopicId": "moe25_p2_frac_1",
    "officialSyllabusRef": "P2 Fractions 1.1–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions of a Whole",
    "subtopic": "Equal parts & unit fractions",
    "stem": "A pizza has 6 equal slices. You share 2 slices. What fraction of the pizza remains?",
    "contextLabel": "Quick revisit",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 2/3",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 1.78,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "problem_interpretation",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Fractions of a Whole retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-fraction-whole",
    "difficultyLevel": 3
  },
  {
    "questionId": "p2_fraction_parts_transfer_1",
    "legacyItemId": "p2_fraction_parts_transfer_1",
    "taskVersionId": "p2_fraction_parts_transfer_1_v1.0",
    "variantFamilyId": "fam_p2_fraction_parts_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_fraction_parts",
    "objectiveCode": "P2-FD-01",
    "objectiveTitle": "Equal Parts of a Whole",
    "officialTopicId": "moe25_p2_frac_1",
    "officialSyllabusRef": "P2 Fractions 1.1–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions of a Whole",
    "subtopic": "Equal parts & unit fractions",
    "stem": "A chocolate bar has 8 equal squares. Kai eats 5 squares. What fraction of the chocolate bar is left?",
    "contextLabel": "New context application",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/8",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 1,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "problem_interpretation",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Fractions of a Whole — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-fraction-whole",
    "difficultyLevel": 4
  },
  {
    "questionId": "p2_place_value_1000_retention_1",
    "legacyItemId": "p2_place_value_1000_retention_1",
    "taskVersionId": "p2_place_value_1000_retention_1_v1.0",
    "variantFamilyId": "fam_p2_place_value_1000_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_place_value_1000",
    "objectiveCode": "P2-WN-01",
    "objectiveTitle": "Hundreds, Tens, and Ones",
    "officialTopicId": "moe25_p2_wn_1",
    "officialSyllabusRef": "P2 Whole Numbers 1.2–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Numbers to 1000",
    "subtopic": "Place value & zero placeholder",
    "stem": "Write the number for 5 hundreds, 0 tens, and 4 ones.",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.67,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "knowledge_retrieval",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Numbers to 1000 retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-place1000",
    "difficultyLevel": 3
  },
  {
    "questionId": "p2_place_value_1000_transfer_1",
    "legacyItemId": "p2_place_value_1000_transfer_1",
    "taskVersionId": "p2_place_value_1000_transfer_1_v1.0",
    "variantFamilyId": "fam_p2_place_value_1000_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_place_value_1000",
    "objectiveCode": "P2-WN-01",
    "objectiveTitle": "Hundreds, Tens, and Ones",
    "officialTopicId": "moe25_p2_wn_1",
    "officialSyllabusRef": "P2 Whole Numbers 1.2–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Numbers to 1000",
    "subtopic": "Place value & zero placeholder",
    "stem": "What number is 40 more than 305?",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 1.89,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "knowledge_retrieval",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Numbers to 1000 — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-place1000",
    "difficultyLevel": 4
  },
  {
    "questionId": "p2_pv_g1",
    "legacyItemId": "p2_pv_g1",
    "taskVersionId": "p2_pv_g1_v1.0",
    "variantFamilyId": "fam_p2_place_value_1000_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_place_value_1000",
    "objectiveCode": "P2-WN-01",
    "objectiveTitle": "Hundreds, Tens, and Ones",
    "officialTopicId": "moe25_p2_wn_1",
    "officialSyllabusRef": "P2 Whole Numbers 1.2–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Numbers to 1000",
    "subtopic": "Place value & zero placeholder",
    "stem": "What number has 6 hundreds, 0 tens, and 9 ones?",
    "contextLabel": "Zero placeholder",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "69"
      },
      {
        "id": "b",
        "label": "609"
      },
      {
        "id": "c",
        "label": "690"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Draw three empty slots for Hundreds, Tens, and Ones.",
      "L1": "Every empty column in the middle still needs a placeholder digit.",
      "L2": "Put each stated count directly into its matching column from left to right.",
      "L3": "Format: [ H ][ T ][ O ] — keep the middle slot filled."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.44,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "knowledge_retrieval"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-place1000",
    "difficultyLevel": 2
  },
  {
    "questionId": "p2_pv_i1",
    "legacyItemId": "p2_pv_i1",
    "taskVersionId": "p2_pv_i1_v1.0",
    "variantFamilyId": "fam_p2_place_value_1000_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p2_place_value_1000",
    "objectiveCode": "P2-WN-01",
    "objectiveTitle": "Hundreds, Tens, and Ones",
    "officialTopicId": "moe25_p2_wn_1",
    "officialSyllabusRef": "P2 Whole Numbers 1.2–1.3",
    "officialPdfPage": 33,
    "cohort": "P2",
    "subject": "Mathematics",
    "level": "P2",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Whole Numbers",
    "strand": "Whole Numbers",
    "topic": "Numbers to 1000",
    "subtopic": "Place value & zero placeholder",
    "stem": "In the number 724, what does the digit 7 stand for?",
    "contextLabel": "Independent check",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "7"
      },
      {
        "id": "b",
        "label": "70"
      },
      {
        "id": "c",
        "label": "700"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice which column the digit sits in, counting from the right.",
      "L1": "A digit’s value depends on its place (hundreds, tens, or ones), not only its face.",
      "L2": "Read the leftmost column name in a 3-digit number.",
      "L3": "Value = digit × [ place value ]."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 1,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.44,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "knowledge_retrieval"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p2-place1000",
    "difficultyLevel": 2
  },
  {
    "questionId": "p3_ap_g1",
    "legacyItemId": "p3_ap_g1",
    "taskVersionId": "p3_ap_g1_v1.0",
    "variantFamilyId": "fam_p3_area_perimeter_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_area_perimeter",
    "objectiveCode": "P3-MG-01",
    "objectiveTitle": "Area and Perimeter of Rectangles",
    "officialTopicId": "moe25_p3_av_1",
    "officialSyllabusRef": "P3 Area and Perimeter 1.1–1.4",
    "officialPdfPage": 36,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "strand": "Measurement & Geometry",
    "topic": "Area & Perimeter",
    "subtopic": "Rectangles & squares",
    "stem": "A card is 8 cm long and 5 cm wide. What is its perimeter?",
    "contextLabel": "Outer boundary",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "13 cm"
      },
      {
        "id": "b",
        "label": "26 cm"
      },
      {
        "id": "c",
        "label": "40 cm"
      }
    ],
    "unitLabel": "cm",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Ask yourself: is the question asking for the outside fence or the inside space?",
      "L1": "A rectangle has four sides altogether — two matching lengths and two matching breadths.",
      "L2": "Add all four outside sides together, or double the sum of length and breadth.",
      "L3": "Perimeter = 2 × (length + breadth) = [ ___ ] cm."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-area-perimeter",
    "difficultyLevel": 4
  },
  {
    "questionId": "p3_ap_i1",
    "legacyItemId": "p3_ap_i1",
    "taskVersionId": "p3_ap_i1_v1.0",
    "variantFamilyId": "fam_p3_area_perimeter_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_area_perimeter",
    "objectiveCode": "P3-MG-01",
    "objectiveTitle": "Area and Perimeter of Rectangles",
    "officialTopicId": "moe25_p3_av_1",
    "officialSyllabusRef": "P3 Area and Perimeter 1.1–1.4",
    "officialPdfPage": 36,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "strand": "Measurement & Geometry",
    "topic": "Area & Perimeter",
    "subtopic": "Rectangles & squares",
    "stem": "A square tile has sides of 6 cm. What is its area?",
    "contextLabel": "Independent check",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "24 cm²"
      },
      {
        "id": "b",
        "label": "36 cm²"
      },
      {
        "id": "c",
        "label": "12 cm²"
      }
    ],
    "unitLabel": "cm²",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice the word \"area\" and the square unit cm².",
      "L1": "Area counts rows of unit squares covering the flat inside surface.",
      "L2": "Multiply the length of one side by the breadth (for a square, side × side).",
      "L3": "Area = side × side = [ ___ ] cm²."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-area-perimeter",
    "difficultyLevel": 4
  },
  {
    "questionId": "p3_area_perimeter_retention_1",
    "legacyItemId": "p3_area_perimeter_retention_1",
    "taskVersionId": "p3_area_perimeter_retention_1_v1.0",
    "variantFamilyId": "fam_p3_area_perimeter_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_area_perimeter",
    "objectiveCode": "P3-MG-01",
    "objectiveTitle": "Area and Perimeter of Rectangles",
    "officialTopicId": "moe25_p3_av_1",
    "officialSyllabusRef": "P3 Area and Perimeter 1.1–1.4",
    "officialPdfPage": 36,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "strand": "Measurement & Geometry",
    "topic": "Area & Perimeter",
    "subtopic": "Rectangles & squares",
    "stem": "A rectangle is 7 cm long and 4 cm wide. What is its area in cm²?",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "cm²",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.11,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "representation_skills",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Area & Perimeter retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-area-perimeter",
    "difficultyLevel": 4
  },
  {
    "questionId": "p3_area_perimeter_transfer_1",
    "legacyItemId": "p3_area_perimeter_transfer_1",
    "taskVersionId": "p3_area_perimeter_transfer_1_v1.0",
    "variantFamilyId": "fam_p3_area_perimeter_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_area_perimeter",
    "objectiveCode": "P3-MG-01",
    "objectiveTitle": "Area and Perimeter of Rectangles",
    "officialTopicId": "moe25_p3_av_1",
    "officialSyllabusRef": "P3 Area and Perimeter 1.1–1.4",
    "officialPdfPage": 36,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Area and Volume",
    "strand": "Measurement & Geometry",
    "topic": "Area & Perimeter",
    "subtopic": "Rectangles & squares",
    "stem": "A rectangular notice board is 9 m long and 3 m wide. What is its perimeter in metres?",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "m",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 3,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.44,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "real_world_application",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "problem_interpretation",
      "representation_skills",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Area & Perimeter — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-area-perimeter",
    "difficultyLevel": 5
  },
  {
    "questionId": "p3_eq_g1",
    "legacyItemId": "p3_eq_g1",
    "taskVersionId": "p3_eq_g1_v1.0",
    "variantFamilyId": "fam_p3_equiv_fractions_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_equiv_fractions",
    "objectiveCode": "P3-FD-01",
    "objectiveTitle": "Equivalent Fractions",
    "officialTopicId": "moe25_p3_frac_1",
    "officialSyllabusRef": "P3 Fractions 1.1–1.2, 1.4",
    "officialPdfPage": 35,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Equivalent Fractions",
    "subtopic": "Generating & simplifying equivalent fractions",
    "stem": "Which fraction is equivalent to 3/4?",
    "contextLabel": "Scaling top and bottom equally",
    "format": "single_choice",
    "optionsPublic": [
      {
        "id": "a",
        "label": "6/8"
      },
      {
        "id": "b",
        "label": "5/6"
      },
      {
        "id": "c",
        "label": "6/4"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice that adding the same number changes a fraction’s size.",
      "L1": "Equivalent fractions come from multiplying or dividing BOTH top and bottom by the same factor.",
      "L2": "Check whether the top and bottom of each option share the same multiplier.",
      "L3": "Try scaling both numerator and denominator by the same small whole number: (top × k) / (bottom × k)."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 1.78,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-equivalent",
    "difficultyLevel": 3
  },
  {
    "questionId": "p3_eq_i1",
    "legacyItemId": "p3_eq_i1",
    "taskVersionId": "p3_eq_i1_v1.0",
    "variantFamilyId": "fam_p3_equiv_fractions_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_equiv_fractions",
    "objectiveCode": "P3-FD-01",
    "objectiveTitle": "Equivalent Fractions",
    "officialTopicId": "moe25_p3_frac_1",
    "officialSyllabusRef": "P3 Fractions 1.1–1.2, 1.4",
    "officialPdfPage": 35,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Equivalent Fractions",
    "subtopic": "Generating & simplifying equivalent fractions",
    "stem": "Express 4/10 in its simplest form.",
    "contextLabel": "Independent check",
    "format": "fraction_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "2/5"
      },
      {
        "id": "b",
        "label": "2/10"
      },
      {
        "id": "c",
        "label": "3/9"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/5",
    "hintsSafe": {
      "L0": "Look for a whole number greater than 1 that divides evenly into both parts.",
      "L1": "Divide both numerator and denominator by the exact same factor.",
      "L2": "Test small even divisors first, then verify no common factor remains.",
      "L3": "Simplified = (numerator ÷ factor) / [ denominator ÷ factor ]."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 1.78,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-equivalent",
    "difficultyLevel": 3
  },
  {
    "questionId": "p3_equiv_fractions_retention_1",
    "legacyItemId": "p3_equiv_fractions_retention_1",
    "taskVersionId": "p3_equiv_fractions_retention_1_v1.0",
    "variantFamilyId": "fam_p3_equiv_fractions_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_equiv_fractions",
    "objectiveCode": "P3-FD-01",
    "objectiveTitle": "Equivalent Fractions",
    "officialTopicId": "moe25_p3_frac_1",
    "officialSyllabusRef": "P3 Fractions 1.1–1.2, 1.4",
    "officialPdfPage": 35,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Equivalent Fractions",
    "subtopic": "Generating & simplifying equivalent fractions",
    "stem": "Express 6/9 in its simplest form.",
    "contextLabel": "Quick revisit",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 2/3",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Equivalent Fractions retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-equivalent",
    "difficultyLevel": 4
  },
  {
    "questionId": "p3_equiv_fractions_transfer_1",
    "legacyItemId": "p3_equiv_fractions_transfer_1",
    "taskVersionId": "p3_equiv_fractions_transfer_1_v1.0",
    "variantFamilyId": "fam_p3_equiv_fractions_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p3_equiv_fractions",
    "objectiveCode": "P3-FD-01",
    "objectiveTitle": "Equivalent Fractions",
    "officialTopicId": "moe25_p3_frac_1",
    "officialSyllabusRef": "P3 Fractions 1.1–1.2, 1.4",
    "officialPdfPage": 35,
    "cohort": "P3",
    "subject": "Mathematics",
    "level": "P3",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Equivalent Fractions",
    "subtopic": "Generating & simplifying equivalent fractions",
    "stem": "Write a fraction equivalent to 2/3 with a denominator of 12.",
    "contextLabel": "New context application",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/8",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 3,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.22,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Equivalent Fractions — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p3-equivalent",
    "difficultyLevel": 5
  },
  {
    "questionId": "p4_ang_i1",
    "legacyItemId": "p4_ang_i1",
    "taskVersionId": "p4_ang_i1_v1.0",
    "variantFamilyId": "fam_p4_angles_turns_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_angles_turns",
    "objectiveCode": "P4-MG-01",
    "objectiveTitle": "Angles, Right Angles, and Turns",
    "officialTopicId": "moe25_p4_geo_1",
    "officialSyllabusRef": "P4 Angles 1.1–1.3 (cf. P3 Angles 1.2)",
    "officialPdfPage": 39,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "strand": "Measurement & Geometry",
    "topic": "Angles & Turns",
    "subtopic": "Acute, right, obtuse & compass turns",
    "stem": "Facing North, you turn clockwise to face South. How many degrees did you turn?",
    "contextLabel": "Independent check",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "90°"
      },
      {
        "id": "b",
        "label": "180°"
      },
      {
        "id": "c",
        "label": "270°"
      }
    ],
    "unitLabel": "°",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Trace the compass directions clockwise starting from North.",
      "L1": "Each quarter-turn (e.g., North to East) equals one right angle.",
      "L2": "Count how many quarter-turns lie between North and South.",
      "L3": "Multiply the number of quarter-turns by 90°."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 1.78,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "mathematical_reasoning",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Scope drift notice: acute/right/obtuse classification is introduced in P3 (p. 36); P4 Angles (p. 39) focuses on ∠ABC/∠a notation, measuring degrees, and drawing angles.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-angle-measure",
    "difficultyLevel": 3
  },
  {
    "questionId": "p4_angles_turns_retention_1",
    "legacyItemId": "p4_angles_turns_retention_1",
    "taskVersionId": "p4_angles_turns_retention_1_v1.0",
    "variantFamilyId": "fam_p4_angles_turns_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_angles_turns",
    "objectiveCode": "P4-MG-01",
    "objectiveTitle": "Angles, Right Angles, and Turns",
    "officialTopicId": "moe25_p4_geo_1",
    "officialSyllabusRef": "P4 Angles 1.1–1.3 (cf. P3 Angles 1.2)",
    "officialPdfPage": 39,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "strand": "Measurement & Geometry",
    "topic": "Angles & Turns",
    "subtopic": "Acute, right, obtuse & compass turns",
    "stem": "How many degrees are in 2 right angles?",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "°",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "mathematical_reasoning",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Angles & Turns retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Scope drift notice: acute/right/obtuse classification is introduced in P3 (p. 36); P4 Angles (p. 39) focuses on ∠ABC/∠a notation, measuring degrees, and drawing angles.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-angle-measure",
    "difficultyLevel": 4
  },
  {
    "questionId": "p4_angles_turns_transfer_1",
    "legacyItemId": "p4_angles_turns_transfer_1",
    "taskVersionId": "p4_angles_turns_transfer_1_v1.0",
    "variantFamilyId": "fam_p4_angles_turns_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_angles_turns",
    "objectiveCode": "P4-MG-01",
    "objectiveTitle": "Angles, Right Angles, and Turns",
    "officialTopicId": "moe25_p4_geo_1",
    "officialSyllabusRef": "P4 Angles 1.1–1.3 (cf. P3 Angles 1.2)",
    "officialPdfPage": 39,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Measurement and Geometry",
    "moeSubStrand": "Geometry",
    "strand": "Measurement & Geometry",
    "topic": "Angles & Turns",
    "subtopic": "Acute, right, obtuse & compass turns",
    "stem": "You are facing East and turn 1 right angle clockwise. How many degrees is that turn?",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "°",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 3,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.22,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "mathematical_reasoning",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "representation_skills",
      "logical_reasoning",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Angles & Turns — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Scope drift notice: acute/right/obtuse classification is introduced in P3 (p. 36); P4 Angles (p. 39) focuses on ∠ABC/∠a notation, measuring degrees, and drawing angles.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-angle-measure",
    "difficultyLevel": 5
  },
  {
    "questionId": "p4_uf_g1",
    "legacyItemId": "p4_uf_g1",
    "taskVersionId": "p4_uf_g1_v1.0",
    "variantFamilyId": "fam_p4_unlike_fractions_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_unlike_fractions",
    "objectiveCode": "P4-FD-01",
    "objectiveTitle": "Adding & Subtracting Unlike Fractions",
    "officialTopicId": "moe25_p4_frac_3",
    "officialSyllabusRef": "P4 Fractions 3.1",
    "officialPdfPage": 37,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Addition & Subtraction of Unlike Fractions",
    "subtopic": "Related denominators",
    "stem": "What is 1/2 + 1/4?",
    "contextLabel": "Unlike denominators",
    "format": "fraction_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "2/6"
      },
      {
        "id": "b",
        "label": "3/4"
      },
      {
        "id": "c",
        "label": "1/4"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/4",
    "hintsSafe": {
      "L0": "Remember to estimate first: should the answer be larger or smaller than the bigger piece?",
      "L1": "We can only add fractions once both pieces share the exact same denominator.",
      "L2": "Convert the fraction with the smaller denominator into an equivalent fraction matching the larger one.",
      "L3": "Rewrite the sum with matching bottoms: [ ? ] / [ common ] + [ ? ] / [ common ]."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "self_monitoring"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-fraction-addsub",
    "difficultyLevel": 4
  },
  {
    "questionId": "p4_uf_i1",
    "legacyItemId": "p4_uf_i1",
    "taskVersionId": "p4_uf_i1_v1.0",
    "variantFamilyId": "fam_p4_unlike_fractions_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_unlike_fractions",
    "objectiveCode": "P4-FD-01",
    "objectiveTitle": "Adding & Subtracting Unlike Fractions",
    "officialTopicId": "moe25_p4_frac_3",
    "officialSyllabusRef": "P4 Fractions 3.1",
    "officialPdfPage": 37,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Addition & Subtraction of Unlike Fractions",
    "subtopic": "Related denominators",
    "stem": "Find 5/6 − 1/3.",
    "contextLabel": "Independent check",
    "format": "fraction_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "4/3"
      },
      {
        "id": "b",
        "label": "3/6 (or 1/2)"
      },
      {
        "id": "c",
        "label": "4/6"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/5",
    "hintsSafe": {
      "L0": "Check the operation sign and make both denominators match before subtracting.",
      "L1": "Scale BOTH the numerator and denominator when converting thirds to sixths.",
      "L2": "Subtract only the numerators while keeping the common denominator.",
      "L3": "Now compute: (5 − [ scaled numerator ]) / common denominator."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "self_monitoring"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-fraction-addsub",
    "difficultyLevel": 4
  },
  {
    "questionId": "p4_unlike_fractions_retention_1",
    "legacyItemId": "p4_unlike_fractions_retention_1",
    "taskVersionId": "p4_unlike_fractions_retention_1_v1.0",
    "variantFamilyId": "fam_p4_unlike_fractions_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_unlike_fractions",
    "objectiveCode": "P4-FD-01",
    "objectiveTitle": "Adding & Subtracting Unlike Fractions",
    "officialTopicId": "moe25_p4_frac_3",
    "officialSyllabusRef": "P4 Fractions 3.1",
    "officialPdfPage": 37,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Addition & Subtraction of Unlike Fractions",
    "subtopic": "Related denominators",
    "stem": "What is 1/2 + 3/8?",
    "contextLabel": "Quick revisit",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 2/3",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.11,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "self_monitoring",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Addition & Subtraction of Unlike Fractions retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-fraction-addsub",
    "difficultyLevel": 4
  },
  {
    "questionId": "p4_unlike_fractions_transfer_1",
    "legacyItemId": "p4_unlike_fractions_transfer_1",
    "taskVersionId": "p4_unlike_fractions_transfer_1_v1.0",
    "variantFamilyId": "fam_p4_unlike_fractions_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p4_unlike_fractions",
    "objectiveCode": "P4-FD-01",
    "objectiveTitle": "Adding & Subtracting Unlike Fractions",
    "officialTopicId": "moe25_p4_frac_3",
    "officialSyllabusRef": "P4 Fractions 3.1",
    "officialPdfPage": 37,
    "cohort": "P4",
    "subject": "Mathematics",
    "level": "P4",
    "pathway": "Core",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Addition & Subtraction of Unlike Fractions",
    "subtopic": "Related denominators",
    "stem": "Tessa drinks 2/5 litre of water in the morning and 3/10 litre in the afternoon. How many litres did she drink altogether?",
    "contextLabel": "New context application",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": "L",
    "inputPlaceholder": "e.g. 3/8",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 2,
      "representation": 2,
      "contextFamiliarity": 3,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.44,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "self_monitoring",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Addition & Subtraction of Unlike Fractions — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p4-fraction-addsub",
    "difficultyLevel": 5
  },
  {
    "questionId": "p5f_equiv_frac_ops__p5f_ef_g1",
    "legacyItemId": "p5f_ef_g1",
    "taskVersionId": "p5f_ef_g1_v1.0",
    "variantFamilyId": "fam_p5f_equiv_frac_ops_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5f_equiv_frac_ops",
    "objectiveCode": "P5F-FD-01",
    "objectiveTitle": "Everyday Fractions (Foundation)",
    "officialTopicId": "moe25_p5f_frac_4",
    "officialSyllabusRef": "P5 Fdn Fractions 4.1",
    "officialPdfPage": 45,
    "cohort": "P5_Foundation",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Foundation",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions (Foundation)",
    "subtopic": "Friendly denominators with visuals",
    "stem": "What is 1/5 + 2/10?",
    "contextLabel": "Foundation scaffolded practice",
    "format": "single_choice",
    "optionsPublic": [
      {
        "id": "a",
        "label": "3/15"
      },
      {
        "id": "b",
        "label": "4/10 (or 2/5)"
      },
      {
        "id": "c",
        "label": "3/10"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Look at the denominators first — are the slices the same size yet?",
      "L1": "Turn the smaller denominator into tenths so both fraction strips align.",
      "L2": "Remember to scale the top number by the same factor as the bottom.",
      "L3": "Now combine the matching tenths and check if it simplifies."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.67,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5f-fraction-ops",
    "difficultyLevel": 3
  },
  {
    "questionId": "p5f_equiv_frac_ops__p5f_ef_i1",
    "legacyItemId": "p5f_ef_i1",
    "taskVersionId": "p5f_ef_i1_v1.0",
    "variantFamilyId": "fam_p5f_equiv_frac_ops_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5f_equiv_frac_ops",
    "objectiveCode": "P5F-FD-01",
    "objectiveTitle": "Everyday Fractions (Foundation)",
    "officialTopicId": "moe25_p5f_frac_4",
    "officialSyllabusRef": "P5 Fdn Fractions 4.1",
    "officialPdfPage": 45,
    "cohort": "P5_Foundation",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Foundation",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions (Foundation)",
    "subtopic": "Friendly denominators with visuals",
    "stem": "Find 3/4 − 1/8.",
    "contextLabel": "Independent check",
    "format": "fraction_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "5/8"
      },
      {
        "id": "b",
        "label": "2/4"
      },
      {
        "id": "c",
        "label": "2/8"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/5",
    "hintsSafe": {
      "L0": "Convert quarters to eighths before subtracting.",
      "L1": "Multiply both numerator and denominator of the first fraction by 2.",
      "L2": "Subtract the numerators and keep the shared denominator.",
      "L3": "Result = (scaled numerator − 1) / common denominator."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 3,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.67,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5f-fraction-ops",
    "difficultyLevel": 3
  },
  {
    "questionId": "p5f_equiv_frac_ops_retention_1",
    "legacyItemId": "p5f_equiv_frac_ops_retention_1",
    "taskVersionId": "p5f_equiv_frac_ops_retention_1_v1.0",
    "variantFamilyId": "fam_p5f_equiv_frac_ops_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5f_equiv_frac_ops",
    "objectiveCode": "P5F-FD-01",
    "objectiveTitle": "Everyday Fractions (Foundation)",
    "officialTopicId": "moe25_p5f_frac_4",
    "officialSyllabusRef": "P5 Fdn Fractions 4.1",
    "officialPdfPage": 45,
    "cohort": "P5_Foundation",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Foundation",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions (Foundation)",
    "subtopic": "Friendly denominators with visuals",
    "stem": "What is 1/4 + 1/8?",
    "contextLabel": "Quick revisit",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 2/3",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 1,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 1,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 1
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "foundational",
    "difficultyMean": 1.67,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Fractions (Foundation) retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5f-fraction-ops",
    "difficultyLevel": 3
  },
  {
    "questionId": "p5f_equiv_frac_ops_transfer_1",
    "legacyItemId": "p5f_equiv_frac_ops_transfer_1",
    "taskVersionId": "p5f_equiv_frac_ops_transfer_1_v1.0",
    "variantFamilyId": "fam_p5f_equiv_frac_ops_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5f_equiv_frac_ops",
    "objectiveCode": "P5F-FD-01",
    "objectiveTitle": "Everyday Fractions (Foundation)",
    "officialTopicId": "moe25_p5f_frac_4",
    "officialSyllabusRef": "P5 Fdn Fractions 4.1",
    "officialPdfPage": 45,
    "cohort": "P5_Foundation",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Foundation",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fractions (Foundation)",
    "subtopic": "Friendly denominators with visuals",
    "stem": "What is 1/2 + 1/8?",
    "contextLabel": "New context application",
    "format": "fraction_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "e.g. 3/8",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 2,
      "steps": 2,
      "abstraction": 1,
      "representation": 2,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 1,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "representation_skills",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Fractions (Foundation) — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5f-fraction-ops",
    "difficultyLevel": 4
  },
  {
    "questionId": "p5s_bar_model_fractions_retention_1",
    "legacyItemId": "p5s_bar_model_fractions_retention_1",
    "taskVersionId": "p5s_bar_model_fractions_retention_1_v1.0",
    "variantFamilyId": "fam_p5s_bar_model_fractions_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_bar_model_fractions",
    "objectiveCode": "P5S-FD-01",
    "objectiveTitle": "Bar Models for Fraction Word Problems",
    "officialTopicId": "moe25_p5s_frac_2",
    "officialSyllabusRef": "P5 Std Fractions 2.1–2.5",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fraction Word Problems",
    "subtopic": "Remainder bar model (unit method)",
    "stem": "After spending 1/3 of his money, Amir had $24 left. How much did he have at first?",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "SGD",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 1,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 3,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.67,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "multi_step_problem_solving",
      "real_world_application",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "multi_step_problem_solving",
      "strategy_selection",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Fraction Word Problems retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original bar-model remainder heuristic mapped to P5 Standard Fractions Four Operations.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5s-fraction-remainder-unitary",
    "difficultyLevel": 6
  },
  {
    "questionId": "p5s_bar_model_fractions_transfer_1",
    "legacyItemId": "p5s_bar_model_fractions_transfer_1",
    "taskVersionId": "p5s_bar_model_fractions_transfer_1_v1.0",
    "variantFamilyId": "fam_p5s_bar_model_fractions_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_bar_model_fractions",
    "objectiveCode": "P5S-FD-01",
    "objectiveTitle": "Bar Models for Fraction Word Problems",
    "officialTopicId": "moe25_p5s_frac_2",
    "officialSyllabusRef": "P5 Std Fractions 2.1–2.5",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fraction Word Problems",
    "subtopic": "Remainder bar model (unit method)",
    "stem": "Siti read 1/4 of a storybook and had 90 pages left to read. How many pages are in the whole book?",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "pages",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 3,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 3,
      "reasoningDemand": 3,
      "languageLoad": 3,
      "scaffolding": 4,
      "transferDemand": 4
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 3.11,
    "purpose": "transfer",
    "instructionalApproaches": [
      "multi_step_problem_solving",
      "real_world_application",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "multi_step_problem_solving",
      "strategy_selection",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Fraction Word Problems — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original bar-model remainder heuristic mapped to P5 Standard Fractions Four Operations.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5s-fraction-remainder-unitary",
    "difficultyLevel": 7
  },
  {
    "questionId": "p5s_bm_g1",
    "legacyItemId": "p5s_bm_g1",
    "taskVersionId": "p5s_bm_g1_v1.0",
    "variantFamilyId": "fam_p5s_bar_model_fractions_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_bar_model_fractions",
    "objectiveCode": "P5S-FD-01",
    "objectiveTitle": "Bar Models for Fraction Word Problems",
    "officialTopicId": "moe25_p5s_frac_2",
    "officialSyllabusRef": "P5 Std Fractions 2.1–2.5",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fraction Word Problems",
    "subtopic": "Remainder bar model (unit method)",
    "stem": "Ben used 3/7 of his savings and had $32 left. How much did he have at first?",
    "contextLabel": "Bar model unit method",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "$56"
      },
      {
        "id": "b",
        "label": "$74.67"
      },
      {
        "id": "c",
        "label": "$24"
      }
    ],
    "unitLabel": "SGD",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Circle which words match the given dollar amount: \"used\" or \"left\"?",
      "L1": "Only divide a known dollar amount by the exact number of equal units it represents.",
      "L2": "Find the unshaded (remaining) units first by subtracting shaded units from the total units.",
      "L3": "Remaining units = [ ___ ]. Find 1 unit = amount left ÷ remaining units, then scale to all units."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 3,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 3,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.67,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "multi_step_problem_solving",
      "real_world_application",
      "error_identification"
    ],
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "multi_step_problem_solving",
      "strategy_selection"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original bar-model remainder heuristic mapped to P5 Standard Fractions Four Operations.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5s-fraction-remainder-unitary",
    "difficultyLevel": 6
  },
  {
    "questionId": "p5s_bm_i1",
    "legacyItemId": "p5s_bm_i1",
    "taskVersionId": "p5s_bm_i1_v1.0",
    "variantFamilyId": "fam_p5s_bar_model_fractions_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_bar_model_fractions",
    "objectiveCode": "P5S-FD-01",
    "objectiveTitle": "Bar Models for Fraction Word Problems",
    "officialTopicId": "moe25_p5s_frac_2",
    "officialSyllabusRef": "P5 Std Fractions 2.1–2.5",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Fractions",
    "strand": "Fractions & Decimals",
    "topic": "Fraction Word Problems",
    "subtopic": "Remainder bar model (unit method)",
    "stem": "After pouring out 2/5 of a bottle of juice, 450 ml remained. How much juice was in the bottle at first?",
    "contextLabel": "Independent check",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "675 ml"
      },
      {
        "id": "b",
        "label": "750 ml"
      },
      {
        "id": "c",
        "label": "300 ml"
      }
    ],
    "unitLabel": "ml",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Match the remaining millilitres to the unshaded boxes of the bar model.",
      "L1": "The denominator shows total units; subtract the poured-out numerator to find remaining units.",
      "L2": "Divide the remaining amount by the remaining units to find 1 unit.",
      "L3": "Total volume = total units × [ value of 1 unit ]."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 3,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 3,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.67,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "multi_step_problem_solving",
      "real_world_application",
      "error_identification"
    ],
    "slpDimensions": [
      "problem_interpretation",
      "representation_skills",
      "multi_step_problem_solving",
      "strategy_selection"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "original_instructional_strategy",
    "legacyMappingFlag": "none",
    "scopeNote": "Original bar-model remainder heuristic mapped to P5 Standard Fractions Four Operations.",
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5s-fraction-remainder-unitary",
    "difficultyLevel": 6
  },
  {
    "questionId": "p5s_pct_g1",
    "legacyItemId": "p5s_pct_g1",
    "taskVersionId": "p5s_pct_g1_v1.0",
    "variantFamilyId": "fam_p5s_percentage_qty_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_percentage_qty",
    "objectiveCode": "P5S-RP-02",
    "objectiveTitle": "Percentage of a Quantity",
    "officialTopicId": "moe25_p5s_pct_1",
    "officialSyllabusRef": "P5 Std Percentage 1.1–1.4",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "strand": "Ratio & Percentage",
    "topic": "Percentage",
    "subtopic": "Benchmark percentages of a quantity",
    "stem": "What is 25% of 120?",
    "contextLabel": "Benchmark percentage",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "25"
      },
      {
        "id": "b",
        "label": "30"
      },
      {
        "id": "c",
        "label": "48"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Does the percent equal a fixed number, or a fraction of the whole?",
      "L1": "Express the percentage as a fraction out of 100, then simplify it.",
      "L2": "Use that clean unit fraction to divide the whole quantity evenly.",
      "L3": "Result = whole ÷ [ fraction denominator ]."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.22,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5-percent-quantity",
    "difficultyLevel": 5
  },
  {
    "questionId": "p5s_pct_i1",
    "legacyItemId": "p5s_pct_i1",
    "taskVersionId": "p5s_pct_i1_v1.0",
    "variantFamilyId": "fam_p5s_percentage_qty_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_percentage_qty",
    "objectiveCode": "P5S-RP-02",
    "objectiveTitle": "Percentage of a Quantity",
    "officialTopicId": "moe25_p5s_pct_1",
    "officialSyllabusRef": "P5 Std Percentage 1.1–1.4",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "strand": "Ratio & Percentage",
    "topic": "Percentage",
    "subtopic": "Benchmark percentages of a quantity",
    "stem": "In a box of 200 beads, 15% are green. How many green beads are there?",
    "contextLabel": "Independent check",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "15"
      },
      {
        "id": "b",
        "label": "30"
      },
      {
        "id": "c",
        "label": "45"
      }
    ],
    "unitLabel": "beads",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Ask: how many groups of 100 are in the total box?",
      "L1": "Find 10% first by dividing by 10, then find 5% as half of 10%.",
      "L2": "Combine 10% and 5% to match the target percentage.",
      "L3": "Total = (10% value) + (half of 10% value)."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.22,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5-percent-quantity",
    "difficultyLevel": 5
  },
  {
    "questionId": "p5s_percentage_qty_retention_1",
    "legacyItemId": "p5s_percentage_qty_retention_1",
    "taskVersionId": "p5s_percentage_qty_retention_1_v1.0",
    "variantFamilyId": "fam_p5s_percentage_qty_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_percentage_qty",
    "objectiveCode": "P5S-RP-02",
    "objectiveTitle": "Percentage of a Quantity",
    "officialTopicId": "moe25_p5s_pct_1",
    "officialSyllabusRef": "P5 Std Percentage 1.1–1.4",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "strand": "Ratio & Percentage",
    "topic": "Percentage",
    "subtopic": "Benchmark percentages of a quantity",
    "stem": "What is 50% of 90?",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 1,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 2
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "standard",
    "difficultyMean": 2.33,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Percentage retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5-percent-quantity",
    "difficultyLevel": 5
  },
  {
    "questionId": "p5s_percentage_qty_transfer_1",
    "legacyItemId": "p5s_percentage_qty_transfer_1",
    "taskVersionId": "p5s_percentage_qty_transfer_1_v1.0",
    "variantFamilyId": "fam_p5s_percentage_qty_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p5s_percentage_qty",
    "objectiveCode": "P5S-RP-02",
    "objectiveTitle": "Percentage of a Quantity",
    "officialTopicId": "moe25_p5s_pct_1",
    "officialSyllabusRef": "P5 Std Percentage 1.1–1.4",
    "officialPdfPage": 41,
    "cohort": "P5_Standard",
    "subject": "Mathematics",
    "level": "P5",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Percentage",
    "strand": "Ratio & Percentage",
    "topic": "Percentage",
    "subtopic": "Benchmark percentages of a quantity",
    "stem": "What is 10% of $240?",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": "SGD",
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 2,
      "representation": 3,
      "contextFamiliarity": 3,
      "reasoningDemand": 2,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.67,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "strategy_selection",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Percentage — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p5-percent-quantity",
    "difficultyLevel": 6
  },
  {
    "questionId": "p6s_alg_g1",
    "legacyItemId": "p6s_alg_g1",
    "taskVersionId": "p6s_alg_g1_v1.0",
    "variantFamilyId": "fam_p6s_algebra_intro_guided_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p6s_algebra_intro",
    "objectiveCode": "P6S-AL-01",
    "objectiveTitle": "Algebraic Expressions & Balance",
    "officialTopicId": "moe25_p6s_alg_1",
    "officialSyllabusRef": "P6 Std Algebra 1.1–1.5",
    "officialPdfPage": 43,
    "cohort": "P6_Standard",
    "subject": "Mathematics",
    "level": "P6",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Algebra",
    "strand": "Algebra",
    "topic": "Algebra",
    "subtopic": "Linear expressions & balance equations",
    "stem": "Solve for m: 3m + 4 = 19",
    "contextLabel": "Balanced equations",
    "format": "numeric_input",
    "optionsPublic": [
      {
        "id": "a",
        "label": "m = 5"
      },
      {
        "id": "b",
        "label": "m = 7"
      },
      {
        "id": "c",
        "label": "m = 15"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Imagine both sides of the equals sign sitting on a level balance scale.",
      "L1": "Use the opposite (inverse) operation to undo extra weights added to the unknown.",
      "L2": "Subtract the constant from both sides first, then share evenly among the unknown boxes.",
      "L3": "Step 1: 3m = 19 − 4. Step 2: divide that result by 3."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 4,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.67,
    "purpose": "guided_practice",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "mathematical_reasoning",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning",
      "self_monitoring"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p6-algebra-equations",
    "difficultyLevel": 6
  },
  {
    "questionId": "p6s_alg_i1",
    "legacyItemId": "p6s_alg_i1",
    "taskVersionId": "p6s_alg_i1_v1.0",
    "variantFamilyId": "fam_p6s_algebra_intro_ind_1",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p6s_algebra_intro",
    "objectiveCode": "P6S-AL-01",
    "objectiveTitle": "Algebraic Expressions & Balance",
    "officialTopicId": "moe25_p6s_alg_1",
    "officialSyllabusRef": "P6 Std Algebra 1.1–1.5",
    "officialPdfPage": 43,
    "cohort": "P6_Standard",
    "subject": "Mathematics",
    "level": "P6",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Algebra",
    "strand": "Algebra",
    "topic": "Algebra",
    "subtopic": "Linear expressions & balance equations",
    "stem": "Nadia has k stickers. Her brother has 4 more than twice her stickers. Which expression shows her brother’s stickers?",
    "contextLabel": "Independent check",
    "format": "single_choice",
    "optionsPublic": [
      {
        "id": "a",
        "label": "2k + 4"
      },
      {
        "id": "b",
        "label": "k + 6"
      },
      {
        "id": "c",
        "label": "2(k + 4)"
      }
    ],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Break the sentence into two phrases: \"twice her stickers\" and \"4 more than\".",
      "L1": "\"Twice\" means multiplying the unknown by 2.",
      "L2": "Combine the multiplied term with the extra amount added after.",
      "L3": "Expression structure: (2 × unknown) + extra."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 4,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 2,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.67,
    "purpose": "independent_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "mathematical_reasoning",
      "error_identification"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning",
      "self_monitoring"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": false,
    "transferContext": null,
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": true,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p6-algebra-simplify",
    "difficultyLevel": 6
  },
  {
    "questionId": "p6s_algebra_intro_retention_1",
    "legacyItemId": "p6s_algebra_intro_retention_1",
    "taskVersionId": "p6s_algebra_intro_retention_1_v1.0",
    "variantFamilyId": "fam_p6s_algebra_intro_retention",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p6s_algebra_intro",
    "objectiveCode": "P6S-AL-01",
    "objectiveTitle": "Algebraic Expressions & Balance",
    "officialTopicId": "moe25_p6s_alg_1",
    "officialSyllabusRef": "P6 Std Algebra 1.1–1.5",
    "officialPdfPage": 43,
    "cohort": "P6_Standard",
    "subject": "Mathematics",
    "level": "P6",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Algebra",
    "strand": "Algebra",
    "topic": "Algebra",
    "subtopic": "Linear expressions & balance equations",
    "stem": "If 4n = 28, what is n?",
    "contextLabel": "Quick revisit",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Take a quiet second to recall the rule or visual model we used before.",
      "L1": "Check the relationship carefully before writing the final value.",
      "L2": "Do one small step at a time and check the units.",
      "L3": "Compare your result to see if it looks sensible for the question."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 1,
      "abstraction": 4,
      "representation": 3,
      "contextFamiliarity": 2,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 3
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 2.78,
    "purpose": "retention_check",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "mathematical_reasoning",
      "retention_retrieval"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning",
      "self_monitoring",
      "knowledge_retention"
    ],
    "isTransferVariant": false,
    "isRetentionVariant": true,
    "transferContext": null,
    "retentionRelevance": "Algebra retrieval check",
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p6-algebra-equations",
    "difficultyLevel": 6
  },
  {
    "questionId": "p6s_algebra_intro_transfer_1",
    "legacyItemId": "p6s_algebra_intro_transfer_1",
    "taskVersionId": "p6s_algebra_intro_transfer_1_v1.0",
    "variantFamilyId": "fam_p6s_algebra_intro_transfer",
    "version": "1.0.0",
    "schemaVersion": "1.0.0",
    "objectiveId": "p6s_algebra_intro",
    "objectiveCode": "P6S-AL-01",
    "objectiveTitle": "Algebraic Expressions & Balance",
    "officialTopicId": "moe25_p6s_alg_1",
    "officialSyllabusRef": "P6 Std Algebra 1.1–1.5",
    "officialPdfPage": 43,
    "cohort": "P6_Standard",
    "subject": "Mathematics",
    "level": "P6",
    "pathway": "Standard",
    "moeStrand": "Number and Algebra",
    "moeSubStrand": "Algebra",
    "strand": "Algebra",
    "topic": "Algebra",
    "subtopic": "Linear expressions & balance equations",
    "stem": "Solve for x: 2x + 5 = 17. Enter the value of x.",
    "contextLabel": "New context application",
    "format": "numeric_input",
    "optionsPublic": [],
    "unitLabel": null,
    "inputPlaceholder": "Enter number",
    "hintsSafe": {
      "L0": "Notice how this new story uses the same underlying idea from the lesson.",
      "L1": "Identify the whole, known part, or relationship before picking an operation.",
      "L2": "Set up the same model you practised, with the new values from this prompt.",
      "L3": "Compute calmly and double-check that your answer fits the question asked."
    },
    "difficulty": {
      "numberComplexity": 3,
      "steps": 2,
      "abstraction": 4,
      "representation": 3,
      "contextFamiliarity": 3,
      "reasoningDemand": 3,
      "languageLoad": 2,
      "scaffolding": 4,
      "transferDemand": 4
    },
    "difficultyVersion": "ws02-9axis-v1",
    "difficultyBand": "stretch",
    "difficultyMean": 3.11,
    "purpose": "transfer",
    "instructionalApproaches": [
      "conceptual_understanding",
      "procedural_fluency",
      "mathematical_reasoning",
      "transfer_unfamiliar_context"
    ],
    "slpDimensions": [
      "conceptual_understanding",
      "procedural_fluency",
      "logical_reasoning",
      "self_monitoring",
      "transfer_of_learning"
    ],
    "isTransferVariant": true,
    "isRetentionVariant": false,
    "transferContext": "Algebra — New context application",
    "retentionRelevance": null,
    "sourceProvenance": "legacy_seed_curated",
    "contentOrigin": "official_syllabus_mapped",
    "legacyMappingFlag": "none",
    "scopeNote": null,
    "authorOrGeneratorId": "demo_author_seed",
    "approvalStatus": "approved_published",
    "publicationStatus": "published",
    "quarantineStatus": "none",
    "requiresHumanReview": false,
    "isActive": true,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z",
    "microTopicId": "sg-math-p6-algebra-equations",
    "difficultyLevel": 7
  }
];
