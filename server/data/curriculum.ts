import type {
  ContentLifecycleStatus,
  GradeLevel,
  LearningObjective,
  Pathway,
  PracticeItem,
  VisualModelConfig,
  WorkedStep,
  AnswerOption,
  MathStrand,
} from '../../src/types/domain';
import { OBJECTIVE_ENRICHMENTS, defaultTopicForStrand } from './curriculumMeta';
import {
  EXISTING_OBJECTIVE_PROVENANCE,
  NEW_SYLLABUS_OBJECTIVES_2025,
} from './syllabusLessons2025';
import { MOE_SYLLABUS_SOURCE_ID } from '../../src/data/moeSyllabus2025';
import { BATCH_P1_P2_LESSONS } from './syllabusBatches/p1p2';
import { BATCH_P3_LESSONS } from './syllabusBatches/p3';
import { BATCH_P4_LESSONS } from './syllabusBatches/p4';
import { BATCH_P5_STANDARD_LESSONS } from './syllabusBatches/p5Standard';
import { BATCH_P5_FOUNDATION_LESSONS } from './syllabusBatches/p5Foundation';
import { BATCH_P6_LESSONS } from './syllabusBatches/p6';
import { P6_STANDARD_GENERATED_OBJECTIVES } from '../../src/data/generatedP6Objectives';

interface RawPracticeItem {
  id: string;
  prompt: string;
  contextLabel: string;
  options: AnswerOption[];
  hints: [string, string, string];
  solutionSummary: string;
  keyTakeaway: string;
}

interface RawObjective {
  id: string;
  code: string;
  title: string;
  level: GradeLevel;
  pathway: Pathway;
  strand: MathStrand;
  estimatedMinutes: number;
  prerequisites: string[];
  summary: string;
  conceptSteps: string[];
  visual: VisualModelConfig;
  workedExample: {
    problem: string;
    steps: WorkedStep[];
    finalAnswer: string;
  };
  guidedItems: RawPracticeItem[];
  independentItems: RawPracticeItem[];
  parentHomeActivity: {
    title: string;
    setting: string;
    steps: string;
  };
  commonMisconceptions: {
    code: string;
    title: string;
    remediation: string;
  }[];
  initialReviewStatus: ContentLifecycleStatus;
}

/**
 * SYNTHETIC DEMONSTRATION CURRICULUM ONLY.
 * Inspired by common primary mathematics topics; NOT MOE-approved,
 * NOT officially endorsed, and NOT verified against official syllabi.
 */
const RAW_CURRICULUM_OBJECTIVES: RawObjective[] = [
  // ---------- P1 CORE ----------
  {
    id: 'p1_number_bonds_10',
    code: 'P1-WN-01',
    title: 'Number Bonds to 10',
    level: 'P1',
    pathway: 'Core',
    strand: 'Whole Numbers',
    estimatedMinutes: 8,
    prerequisites: [],
    summary: 'Break 10 into two helpful parts so addition and subtraction become mental habits.',
    conceptSteps: [
      'A whole number can be split into two parts without changing how many objects there are in total.',
      'Knowing pairs that make 10 (such as 6 and 4, or 7 and 3) helps you add larger numbers later.',
      'Swap the two parts (6 + 4 and 4 + 6) — the whole stays 10.'
    ],
    visual: {
      type: 'number_bond',
      caption: 'Slide to split 10 counters into two parts. Watch how the whole stays 10.',
      defaultA: 6,
      defaultB: 4,
      defaultC: 10,
      labelA: 'Part A',
      labelB: 'Part B',
      unit: 'counters'
    },
    workedExample: {
      problem: 'Mei has 10 stickers. She puts 7 on her blue notebook and the rest on her yellow notebook. How many are on her yellow notebook?',
      steps: [
        { title: 'Identify the whole', expression: 'Whole = 10', explanation: 'There are 10 stickers altogether.' },
        { title: 'Identify the known part', expression: 'Part A = 7', explanation: '7 stickers are already on the blue notebook.' },
        { title: 'Find the missing part', expression: '10 − 7 = 3', explanation: 'Count up from 7 to 10: 8, 9, 10. That is 3 stickers.' }
      ],
      finalAnswer: '3 stickers'
    },
    guidedItems: [
      {
        id: 'p1_nb_g1',
        prompt: 'Which number pairs with 4 to make 10?',
        contextLabel: 'Part–whole reasoning',
        options: [
          { id: 'a', label: '5', isCorrect: false, misconceptionCode: 'off_by_one_bond', misconceptionSummary: 'Miscounted by 1 when bridging to 10.', simulatedTutorNote: 'Close! Try counting up from 4: 5, 6, 7, 8, 9, 10. How many fingers did you raise?' },
          { id: 'b', label: '6', isCorrect: true, simulatedTutorNote: '4 and 6 join together to make the whole 10.' },
          { id: 'c', label: '14', isCorrect: false, misconceptionCode: 'added_instead_of_part', misconceptionSummary: 'Added the known part to the whole instead of finding the missing part.', simulatedTutorNote: '10 is already the whole! Adding 4 gives 14, which is bigger than 10. Try finding the smaller missing part.' }
        ],
        hints: [
          'Start at 4 and count up until you reach 10.',
          'Imagine a ten-frame with 4 counters filled. How many empty boxes remain?',
          '10 − 4 leaves 6 empty boxes.'
        ],
        solutionSummary: '4 + 6 = 10, so the missing part is 6.',
        keyTakeaway: 'Pairs that make 10 always add up to 10, never more.'
      }
    ],
    independentItems: [
      {
        id: 'p1_nb_i1',
        prompt: 'There are 10 buns on a tray. 8 are pandan buns and the rest are red bean buns. How many red bean buns are there?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '2', isCorrect: true, simulatedTutorNote: '8 and 2 make 10.' },
          { id: 'b', label: '3', isCorrect: false, misconceptionCode: 'off_by_one_bond', misconceptionSummary: 'Miscounted by 1 when bridging to 10.', simulatedTutorNote: '8 + 3 = 11, which is 1 too many.' },
          { id: 'c', label: '18', isCorrect: false, misconceptionCode: 'added_instead_of_part', misconceptionSummary: 'Added the known part to the whole.', simulatedTutorNote: '10 is the total number of buns on the tray, so the missing part must be smaller than 10.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '10 − 8 = 2 red bean buns.',
        keyTakeaway: 'Check whether the problem asks for a part or the whole.'
      }
    ],
    parentHomeActivity: {
      title: 'Ten-Peg Laundry Check',
      setting: 'At home (kitchen or balcony)',
      steps: 'Take 10 clothes pegs or spoons. Hide some under a towel and ask your child how many must be hiding to make 10 altogether.'
    },
    commonMisconceptions: [
      { code: 'added_instead_of_part', title: 'Adding the known part to the whole', remediation: 'Always circle the whole number first and check that each part is smaller than the whole.' },
      { code: 'off_by_one_bond', title: 'Off-by-one counting to 10', remediation: 'Use two rows of 5 counters so 10 is seen visually without finger miscounts.' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p1_add_sub_20',
    code: 'P1-WN-02',
    title: 'Making 10 to Add Within 20',
    level: 'P1',
    pathway: 'Core',
    strand: 'Whole Numbers',
    estimatedMinutes: 10,
    prerequisites: ['p1_number_bonds_10'],
    summary: 'Bridge through 10 to add two single-digit numbers accurately and calmly.',
    conceptSteps: [
      'When adding 8 + 5, split 5 into 2 and 3 so 8 + 2 makes 10 first.',
      'Then add the remaining part: 10 + 3 = 13.',
      'This strategy reduces counting errors and builds speed naturally.'
    ],
    visual: {
      type: 'number_bond',
      caption: 'Adjust the two parts of the second number to see how bridging to 10 works.',
      defaultA: 8,
      defaultB: 5,
      defaultC: 13,
      labelA: 'First number',
      labelB: 'Add on',
      unit: 'cubes'
    },
    workedExample: {
      problem: 'Find 9 + 6 by making 10 first.',
      steps: [
        { title: 'See what 9 needs', expression: '9 + 1 = 10', explanation: '9 needs just 1 more to reach 10.' },
        { title: 'Split 6 into 1 and 5', expression: '6 = 1 + 5', explanation: 'Borrow 1 from 6, leaving 5.' },
        { title: 'Add the rest to 10', expression: '10 + 5 = 15', explanation: '10 and 5 make 15.' }
      ],
      finalAnswer: '15'
    },
    guidedItems: [
      {
        id: 'p1_add20_g1',
        prompt: 'What is 8 + 6 using the make-10 strategy?',
        contextLabel: 'Bridging through 10',
        options: [
          { id: 'a', label: '13', isCorrect: false, misconceptionCode: 'off_by_one_bridge', misconceptionSummary: 'Miscounted remaining part after making 10.', simulatedTutorNote: '8 needs 2 to make 10. After taking 2 from 6, there are 4 left, not 3.' },
          { id: 'b', label: '14', isCorrect: true, simulatedTutorNote: '8 + 2 = 10, and 10 + 4 = 14.' },
          { id: 'c', label: '15', isCorrect: false, misconceptionCode: 'off_by_one_bridge', misconceptionSummary: 'Miscounted remaining part after making 10.', simulatedTutorNote: 'Check 6 − 2 = 4, so 10 + 4 = 14.' }
        ],
        hints: [
          'How many more does 8 need to make 10?',
          'Split 6 into 2 and 4.',
          'Now add 10 + 4.'
        ],
        solutionSummary: '8 + 6 = (8 + 2) + 4 = 10 + 4 = 14.',
        keyTakeaway: 'Always fill up to 10 first, then add what is left over.'
      }
    ],
    independentItems: [
      {
        id: 'p1_add20_i1',
        prompt: 'Ravi has 7 marbles and wins 6 more. How many marbles does he have now?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '12', isCorrect: false, misconceptionCode: 'off_by_one_bridge', misconceptionSummary: 'Off-by-one when bridging through 10.', simulatedTutorNote: '7 + 3 = 10. 6 − 3 = 3 left, so 10 + 3 = 13.' },
          { id: 'b', label: '13', isCorrect: true, simulatedTutorNote: '7 + 3 = 10, then 10 + 3 = 13.' },
          { id: 'c', label: '14', isCorrect: false, misconceptionCode: 'off_by_one_bridge', misconceptionSummary: 'Off-by-one when bridging through 10.', simulatedTutorNote: 'Check 6 split into 3 and 3.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '7 + 6 = 13 marbles.',
        keyTakeaway: 'Splitting the smaller number makes 10 cleanly.'
      }
    ],
    parentHomeActivity: {
      title: 'Fruit Bowl Bridging',
      setting: 'Dinner table',
      steps: 'Group 8 grapes on one plate and 5 on another. Ask your child to move just enough grapes to make a full plate of 10, then read the total.'
    },
    commonMisconceptions: [
      { code: 'off_by_one_bridge', title: 'Miscounting what remains after making 10', remediation: 'Write down the split of the second number explicitly before adding.' }
    ],
    initialReviewStatus: 'in_review'
  },

  // ---------- P2 CORE ----------
  {
    id: 'p2_place_value_1000',
    code: 'P2-WN-01',
    title: 'Hundreds, Tens, and Ones',
    level: 'P2',
    pathway: 'Core',
    strand: 'Whole Numbers',
    estimatedMinutes: 10,
    prerequisites: ['p1_add_sub_20'],
    summary: 'Read and regroup 3-digit numbers using place value disks.',
    conceptSteps: [
      'Each digit’s value depends on its place: hundreds, tens, or ones.',
      'In 342, the digit 4 stands for 4 tens (40), not 4.',
      'When there are 0 tens, like in 305, we must still write the 0 to hold the tens place.'
    ],
    visual: {
      type: 'place_value',
      caption: 'Adjust hundreds, tens, and ones disks to see how the expanded form updates live.',
      defaultA: 3,
      defaultB: 4,
      defaultC: 2,
      labelA: 'Hundreds',
      labelB: 'Tens'
    },
    workedExample: {
      problem: 'What is the value of the digit 5 in 458?',
      steps: [
        { title: 'Place digits in columns', expression: '4 hundreds · 5 tens · 8 ones', explanation: 'Line up the place values from right to left.' },
        { title: 'Locate the digit 5', expression: '5 is in the tens place', explanation: 'It is the second digit from the right.' },
        { title: 'Convert to value', expression: '5 tens = 50', explanation: 'Five groups of ten equal 50.' }
      ],
      finalAnswer: '50'
    },
    guidedItems: [
      {
        id: 'p2_pv_g1',
        prompt: 'What number has 6 hundreds, 0 tens, and 9 ones?',
        contextLabel: 'Zero placeholder',
        options: [
          { id: 'a', label: '69', isCorrect: false, misconceptionCode: 'dropped_zero_placeholder', misconceptionSummary: 'Omitted zero in the tens place.', simulatedTutorNote: '69 only has 6 tens and 9 ones! Remember the 0 holds the empty tens place.' },
          { id: 'b', label: '609', isCorrect: true, simulatedTutorNote: '6 in hundreds, 0 in tens, 9 in ones makes 609.' },
          { id: 'c', label: '690', isCorrect: false, misconceptionCode: 'swapped_tens_ones', misconceptionSummary: 'Swapped tens and ones digits.', simulatedTutorNote: '690 has 9 tens and 0 ones. The question says 0 tens and 9 ones.' }
        ],
        hints: [
          'Draw three blanks: Hundreds, Tens, Ones.',
          'Put 6 in Hundreds, 0 in Tens, and 9 in Ones.',
          'Read the three digits together left to right.'
        ],
        solutionSummary: '600 + 0 + 9 = 609.',
        keyTakeaway: 'Never drop a zero in the middle of a 3-digit number.'
      }
    ],
    independentItems: [
      {
        id: 'p2_pv_i1',
        prompt: 'In the number 724, what does the digit 7 stand for?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '7', isCorrect: false, misconceptionCode: 'face_vs_place_value', misconceptionSummary: 'Confused face value of digit with place value.', simulatedTutorNote: '7 is the digit’s face value, but it sits in the hundreds column.' },
          { id: 'b', label: '70', isCorrect: false, misconceptionCode: 'place_value_shift', misconceptionSummary: 'Shifted place value column by one place.', simulatedTutorNote: '70 would be in the tens place. Here 7 is in the hundreds place.' },
          { id: 'c', label: '700', isCorrect: true, simulatedTutorNote: '7 hundreds equals 700.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '7 is in the hundreds place, so it stands for 700.',
        keyTakeaway: 'Place determines a digit’s value.'
      }
    ],
    parentHomeActivity: {
      title: 'HDB Block Number Read',
      setting: 'Walking around the neighbourhood',
      steps: 'Spot a 3-digit HDB block number like 408. Ask what each digit stands for, especially when a zero appears in the middle.'
    },
    commonMisconceptions: [
      { code: 'dropped_zero_placeholder', title: 'Dropping the zero placeholder', remediation: 'Always draw H | T | O columns before writing the final number.' },
      { code: 'face_vs_place_value', title: 'Confusing digit face value and place value', remediation: 'Ask "How many hundreds/tens/ones?" rather than just "What digit is that?"' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p2_fraction_parts',
    code: 'P2-FD-01',
    title: 'Equal Parts of a Whole',
    level: 'P2',
    pathway: 'Core',
    strand: 'Fractions & Decimals',
    estimatedMinutes: 10,
    prerequisites: ['p2_place_value_1000'],
    summary: 'See how numerator and denominator describe equal parts of one whole strip.',
    conceptSteps: [
      'A fraction only describes parts when every piece is the exact same size.',
      'The bottom number (denominator) counts total equal parts in 1 whole.',
      'The top number (numerator) counts how many equal parts are shaded.'
    ],
    visual: {
      type: 'fraction_strips',
      caption: 'Compare two fraction strips. Notice that more equal parts means each individual part is smaller.',
      defaultA: 2,
      defaultB: 4,
      defaultC: 6,
      labelA: 'Shaded parts',
      labelB: 'Denominator A'
    },
    workedExample: {
      problem: 'A kueh is cut into 8 equal slices. Wei eats 3 slices. What fraction of the kueh is left?',
      steps: [
        { title: 'Whole in eighths', expression: '1 whole = 8/8', explanation: 'All 8 equal slices make one whole kueh.' },
        { title: 'Subtract eaten slices', expression: '8 − 3 = 5 slices left', explanation: 'Count the remaining unshaded parts.' },
        { title: 'Write as a fraction', expression: '5/8', explanation: '5 remaining slices out of 8 total equal slices.' }
      ],
      finalAnswer: '5/8'
    },
    guidedItems: [
      {
        id: 'p2_frac_g1',
        prompt: 'Which fraction is greater: 1/3 or 1/6?',
        contextLabel: 'Unit fraction comparison',
        options: [
          { id: 'a', label: '1/3', isCorrect: true, simulatedTutorNote: 'Sharing 1 bar among 3 gives bigger pieces than sharing among 6.' },
          { id: 'b', label: '1/6', isCorrect: false, misconceptionCode: 'bigger_denom_bigger_frac', misconceptionSummary: 'Assumed a larger denominator means a larger fraction.', simulatedTutorNote: 'Cutting the same strip into 6 equal parts makes each slice smaller than cutting it into 3!' },
          { id: 'c', label: 'They are equal', isCorrect: false, misconceptionCode: 'equal_numerators_confusion', misconceptionSummary: 'Ignored denominator size when numerators matched.', simulatedTutorNote: 'Check the denominator: 3 equal parts vs 6 equal parts of the same whole.' }
        ],
        hints: [
          'Picture two identical waffles. One is cut into 3 slices, one into 6.',
          'Which single slice is wider?',
          'Fewer equal cuts means each piece is bigger.'
        ],
        solutionSummary: '1/3 is greater than 1/6.',
        keyTakeaway: 'For the same whole, a bigger denominator means smaller pieces.'
      }
    ],
    independentItems: [
      {
        id: 'p2_frac_i1',
        prompt: 'A ribbon is divided into 5 equal pieces. Lin uses 2 pieces. What fraction of the ribbon is left?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '2/5', isCorrect: false, misconceptionCode: 'read_used_not_left', misconceptionSummary: 'Gave the fraction used instead of the fraction remaining.', simulatedTutorNote: '2/5 was used. The question asks how much is left.' },
          { id: 'b', label: '3/5', isCorrect: true, simulatedTutorNote: '5 − 2 = 3 equal pieces left out of 5.' },
          { id: 'c', label: '3/2', isCorrect: false, misconceptionCode: 'wrong_denominator', misconceptionSummary: 'Used remaining or used pieces as denominator instead of total equal parts.', simulatedTutorNote: 'The denominator is always the total number of equal parts in 1 whole (5).' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '5/5 − 2/5 = 3/5 of the ribbon is left.',
        keyTakeaway: 'Read carefully whether a question asks for used or remaining parts.'
      }
    ],
    parentHomeActivity: {
      title: 'Kueh & Sandwich Halves',
      setting: 'Afternoon snack',
      steps: 'Fold a paper napkin or cut bread into halves, quarters, and eighths. Compare why one quarter is bigger than one eighth.'
    },
    commonMisconceptions: [
      { code: 'bigger_denom_bigger_frac', title: 'Thinking larger denominator means larger fraction', remediation: 'Compare two strips of identical length divided into different numbers of equal parts.' }
    ],
    initialReviewStatus: 'approved_published'
  },

  // ---------- P3 CORE ----------
  {
    id: 'p3_equiv_fractions',
    code: 'P3-FD-01',
    title: 'Equivalent Fractions',
    level: 'P3',
    pathway: 'Core',
    strand: 'Fractions & Decimals',
    estimatedMinutes: 12,
    prerequisites: ['p2_fraction_parts'],
    summary: 'Spot fractions that cover the exact same length using multiplication or division.',
    conceptSteps: [
      'Equivalent fractions look different but take up the exact same amount of one whole.',
      'Multiply BOTH numerator and denominator by the same whole number to keep the value unchanged.',
      'To simplify, divide both top and bottom by a common factor.'
    ],
    visual: {
      type: 'fraction_strips',
      caption: 'Set the top strip to 2/4 and compare against 6ths or 8ths to see exact alignment.',
      defaultA: 1,
      defaultB: 2,
      defaultC: 4,
      labelA: 'Shaded parts',
      labelB: 'Denominator A'
    },
    workedExample: {
      problem: 'Fill in the missing numerator: 2/3 = ?/9',
      steps: [
        { title: 'Compare denominators', expression: '3 × 3 = 9', explanation: 'The denominator was multiplied by 3.' },
        { title: 'Apply the same multiplier', expression: '2 × 3 = 6', explanation: 'Multiply the numerator by 3 as well.' },
        { title: 'Verify equality', expression: '2/3 = 6/9', explanation: 'Each third was split into 3 smaller equal parts.' }
      ],
      finalAnswer: '6'
    },
    guidedItems: [
      {
        id: 'p3_eq_g1',
        prompt: 'Which fraction is equivalent to 3/4?',
        contextLabel: 'Scaling top and bottom equally',
        options: [
          { id: 'a', label: '6/8', isCorrect: true, simulatedTutorNote: 'Both 3 and 4 were multiplied by 2: 6/8.' },
          { id: 'b', label: '5/6', isCorrect: false, misconceptionCode: 'added_constant_to_frac', misconceptionSummary: 'Added the same number (+2) to numerator and denominator instead of multiplying.', simulatedTutorNote: 'Adding 2 to both top and bottom changes the value of a fraction. We must multiply or divide.' },
          { id: 'c', label: '6/4', isCorrect: false, misconceptionCode: 'scaled_numerator_only', misconceptionSummary: 'Multiplied only the numerator and left denominator unchanged.', simulatedTutorNote: 'Multiplying only the top doubles the amount! Multiply the bottom by 2 too.' }
        ],
        hints: [
          'Multiply both numerator and denominator by the same number.',
          'Try multiplying both 3 and 4 by 2.',
          '3 × 2 = 6 and 4 × 2 = 8.'
        ],
        solutionSummary: '3/4 = (3 × 2)/(4 × 2) = 6/8.',
        keyTakeaway: 'Never add a constant to top and bottom — always multiply or divide equally.'
      }
    ],
    independentItems: [
      {
        id: 'p3_eq_i1',
        prompt: 'Express 4/10 in its simplest form.',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '2/5', isCorrect: true, simulatedTutorNote: 'Dividing both 4 and 10 by 2 gives 2/5.' },
          { id: 'b', label: '2/10', isCorrect: false, misconceptionCode: 'scaled_numerator_only', misconceptionSummary: 'Divided only the numerator.', simulatedTutorNote: 'Remember to divide the denominator by 2 as well.' },
          { id: 'c', label: '3/9', isCorrect: false, misconceptionCode: 'added_constant_to_frac', misconceptionSummary: 'Subtracted 1 from top and bottom instead of dividing.', simulatedTutorNote: 'Subtracting changes the fraction’s size; divide by a common factor instead.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: 'Divide numerator and denominator by 2: 4/10 = 2/5.',
        keyTakeaway: 'Equivalent fractions keep the exact same ratio of shaded to total parts.'
      }
    ],
    parentHomeActivity: {
      title: 'Measuring Cup Check',
      setting: 'Kitchen counter',
      steps: 'Fill a measuring cup to 1/2. Show that two 1/4-cup scoops reach the exact same line on the jug.'
    },
    commonMisconceptions: [
      { code: 'added_constant_to_frac', title: 'Adding the same number to top and bottom', remediation: 'Test with fraction strips: 1/2 is not equal to 2/3 (+1/+1).' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p3_area_perimeter',
    code: 'P3-MG-01',
    title: 'Area and Perimeter of Rectangles',
    level: 'P3',
    pathway: 'Core',
    strand: 'Measurement & Geometry',
    estimatedMinutes: 12,
    prerequisites: ['p2_place_value_1000'],
    summary: 'Distinguish the space inside (area) from the boundary around (perimeter).',
    conceptSteps: [
      'Area measures the number of 1 cm × 1 cm unit squares inside a shape.',
      'Perimeter measures the total length around all four outside edges.',
      'Two rectangles can have the same area but very different perimeters.'
    ],
    visual: {
      type: 'area_grid',
      caption: 'Resize length and breadth to compare the shaded inside area against the outer border perimeter.',
      defaultA: 6,
      defaultB: 4,
      labelA: 'Length',
      labelB: 'Breadth',
      unit: 'cm'
    },
    workedExample: {
      problem: 'A rectangular garden patch is 7 m long and 4 m wide. Find its perimeter and area.',
      steps: [
        { title: 'Add all four sides for perimeter', expression: '7 + 4 + 7 + 4 = 22 m', explanation: 'Two lengths and two breadths go around the patch.' },
        { title: 'Multiply length by breadth for area', expression: '7 × 4 = 28 m²', explanation: 'There are 4 rows of 7 square metres inside.' }
      ],
      finalAnswer: 'Perimeter = 22 m, Area = 28 m²'
    },
    guidedItems: [
      {
        id: 'p3_ap_g1',
        prompt: 'A card is 8 cm long and 5 cm wide. What is its perimeter?',
        contextLabel: 'Outer boundary',
        options: [
          { id: 'a', label: '13 cm', isCorrect: false, misconceptionCode: 'half_perimeter', misconceptionSummary: 'Added only one length and one breadth.', simulatedTutorNote: '8 + 5 covers only two sides (half way around)! Remember a rectangle has 4 sides.' },
          { id: 'b', label: '26 cm', isCorrect: true, simulatedTutorNote: '8 + 5 + 8 + 5 = 26 cm around all four sides.' },
          { id: 'c', label: '40 cm', isCorrect: false, misconceptionCode: 'perimeter_vs_area', misconceptionSummary: 'Calculated area (length × breadth) when asked for perimeter.', simulatedTutorNote: '8 × 5 = 40 cm² is the area inside. Perimeter asks for the fence around the outside.' }
        ],
        hints: [
          'Perimeter is the distance all the way around the outside.',
          'Add 8 + 5 + 8 + 5.',
          'Or find 2 × (8 + 5).'
        ],
        solutionSummary: 'Perimeter = 2 × (8 + 5) = 26 cm.',
        keyTakeaway: 'Perimeter = walk around the edge; Area = cover the inside.'
      }
    ],
    independentItems: [
      {
        id: 'p3_ap_i1',
        prompt: 'A square tile has sides of 6 cm. What is its area?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '24 cm²', isCorrect: false, misconceptionCode: 'perimeter_vs_area', misconceptionSummary: 'Calculated perimeter instead of area.', simulatedTutorNote: '6 × 4 = 24 cm is the perimeter around the square.' },
          { id: 'b', label: '36 cm²', isCorrect: true, simulatedTutorNote: '6 × 6 = 36 square centimetres inside.' },
          { id: 'c', label: '12 cm²', isCorrect: false, misconceptionCode: 'added_sides_for_area', misconceptionSummary: 'Added side + side instead of multiplying.', simulatedTutorNote: 'Area counts rows of unit squares: 6 rows of 6.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: 'Area = 6 × 6 = 36 cm².',
        keyTakeaway: 'Check the units too: cm for perimeter, cm² for area.'
      }
    ],
    parentHomeActivity: {
      title: 'Floor Tile Count',
      setting: 'Living room floor',
      steps: 'Pick a rectangular rug or tiled zone. Count the tiles along one length and one breadth to estimate area, then walk the edges to feel perimeter.'
    },
    commonMisconceptions: [
      { code: 'perimeter_vs_area', title: 'Swapping area and perimeter formulas', remediation: 'Connect perimeter to fencing/frame length (m) and area to carpet/tiles inside (m²).' },
      { code: 'half_perimeter', title: 'Adding only two sides for perimeter', remediation: 'Trace all four sides with a finger before calculating.' }
    ],
    initialReviewStatus: 'approved_published'
  },

  // ---------- P4 CORE ----------
  {
    id: 'p4_unlike_fractions',
    code: 'P4-FD-01',
    title: 'Adding & Subtracting Unlike Fractions',
    level: 'P4',
    pathway: 'Core',
    strand: 'Fractions & Decimals',
    estimatedMinutes: 14,
    prerequisites: ['p3_equiv_fractions'],
    summary: 'Make denominators the same first before adding or subtracting numerators.',
    conceptSteps: [
      'You can only add pieces that are the exact same size (same denominator).',
      'Convert the fraction(s) to equivalent fractions with a common denominator.',
      'Add or subtract only the numerators, keeping the common denominator.'
    ],
    visual: {
      type: 'fraction_strips',
      caption: 'Align two strips to a shared denominator before combining their shaded parts.',
      defaultA: 1,
      defaultB: 2,
      defaultC: 6,
      labelA: 'Strip A parts',
      labelB: 'Denominator A'
    },
    workedExample: {
      problem: 'Find 1/3 + 1/6.',
      steps: [
        { title: 'Find a common denominator', expression: 'Multiples of 3: 3, 6...', explanation: '6 is a multiple of 3, so convert 1/3 into sixths.' },
        { title: 'Convert 1/3', expression: '1/3 = 2/6', explanation: 'Multiply top and bottom by 2.' },
        { title: 'Add the sixths', expression: '2/6 + 1/6 = 3/6 = 1/2', explanation: 'Add only the numerators (2 + 1 = 3), then simplify.' }
      ],
      finalAnswer: '1/2'
    },
    guidedItems: [
      {
        id: 'p4_uf_g1',
        prompt: 'What is 1/2 + 1/4?',
        contextLabel: 'Unlike denominators',
        options: [
          { id: 'a', label: '2/6', isCorrect: false, misconceptionCode: 'add_denominators', misconceptionSummary: 'Added both numerators and denominators directly.', simulatedTutorNote: 'Adding denominators shrinks the piece size! 1/2 + 1/4 must be bigger than 1/2, whereas 2/6 is smaller than 1/2.' },
          { id: 'b', label: '3/4', isCorrect: true, simulatedTutorNote: '1/2 becomes 2/4. Then 2/4 + 1/4 = 3/4.' },
          { id: 'c', label: '1/4', isCorrect: false, misconceptionCode: 'subtracted_wrongly', misconceptionSummary: 'Subtracted instead of adding.', simulatedTutorNote: 'The sign is +, so we combine the two lengths.' }
        ],
        hints: [
          'Change 1/2 into an equivalent fraction with denominator 4.',
          '1/2 = 2/4.',
          'Now add 2/4 + 1/4.'
        ],
        solutionSummary: '2/4 + 1/4 = 3/4.',
        keyTakeaway: 'Never add denominators — make the piece sizes match first.'
      }
    ],
    independentItems: [
      {
        id: 'p4_uf_i1',
        prompt: 'Find 5/6 − 1/3.',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '4/3', isCorrect: false, misconceptionCode: 'add_denominators', misconceptionSummary: 'Subtracted denominators straight across.', simulatedTutorNote: 'Check the size: 4/3 is more than 1 whole, which cannot come from subtracting 1/3 from 5/6!' },
          { id: 'b', label: '3/6 (or 1/2)', isCorrect: true, simulatedTutorNote: '1/3 = 2/6. Then 5/6 − 2/6 = 3/6 = 1/2.' },
          { id: 'c', label: '4/6', isCorrect: false, misconceptionCode: 'forgot_to_scale_num', misconceptionSummary: 'Changed denominator to 6 without scaling the numerator of 1/3.', simulatedTutorNote: 'When 3 becomes 6 (×2), numerator 1 must also become 2.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '5/6 − 2/6 = 3/6 = 1/2.',
        keyTakeaway: 'Always scale the numerator whenever you change the denominator.'
      }
    ],
    parentHomeActivity: {
      title: 'Recipe Fraction Combine',
      setting: 'Kitchen baking or drinks',
      steps: 'Ask how much water is in a jug if you pour 1/2 cup and then 1/4 cup. Notice how 1/2 equals two quarter-cups.'
    },
    commonMisconceptions: [
      { code: 'add_denominators', title: 'Adding numerators AND denominators', remediation: 'Estimate against 1/2 benchmark first to spot impossible answers immediately.' },
      { code: 'forgot_to_scale_num', title: 'Changing denominator without scaling numerator', remediation: 'Draw paired arrows (×2) on both top and bottom numbers.' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p4_angles_turns',
    code: 'P4-MG-01',
    title: 'Angles, Right Angles, and Turns',
    level: 'P4',
    pathway: 'Core',
    strand: 'Measurement & Geometry',
    estimatedMinutes: 12,
    prerequisites: ['p3_area_perimeter'],
    summary: 'Measure acute, right, obtuse, and straight angles using quarter-turns.',
    conceptSteps: [
      'A full turn measures 360°.',
      'A quarter-turn is a right angle (90°); a half-turn is a straight angle (180°).',
      'Angles less than 90° are acute; angles between 90° and 180° are obtuse.'
    ],
    visual: {
      type: 'angle_dial',
      caption: 'Rotate the angle arm around the protractor dial to observe acute, right, obtuse, and straight angles.',
      defaultA: 120,
      defaultB: 90,
      labelA: 'Angle size',
      unit: '°'
    },
    workedExample: {
      problem: 'A fan blade turns 3 right angles clockwise. How many degrees did it turn?',
      steps: [
        { title: 'Recall 1 right angle', expression: '1 right angle = 90°', explanation: 'One quarter-turn is 90 degrees.' },
        { title: 'Multiply by 3', expression: '3 × 90° = 270°', explanation: 'Three quarter-turns cover 270 degrees.' }
      ],
      finalAnswer: '270°'
    },
    guidedItems: [
      {
        id: 'p4_ang_g1',
        prompt: 'An angle measures 135°. What type of angle is it?',
        contextLabel: 'Angle classification',
        options: [
          { id: 'a', label: 'Acute', isCorrect: false, misconceptionCode: 'angle_type_swap', misconceptionSummary: 'Confused acute (<90°) with obtuse (90°–180°).', simulatedTutorNote: '135° is wider than a square corner (90°). Acute angles are sharper than 90°.' },
          { id: 'b', label: 'Obtuse', isCorrect: true, simulatedTutorNote: '135° sits between 90° and 180°, so it is obtuse.' },
          { id: 'c', label: 'Right', isCorrect: false, misconceptionCode: 'angle_type_swap', misconceptionSummary: 'Did not compare against 90°.', simulatedTutorNote: 'A right angle is exactly 90°.' }
        ],
        hints: [
          'Compare 135° against 90° (a right angle) and 180° (a straight line).',
          'Is 135° larger or smaller than 90°?',
          'Angles between 90° and 180° are called obtuse.'
        ],
        solutionSummary: 'Since 90° < 135° < 180°, it is an obtuse angle.',
        keyTakeaway: 'Always benchmark angles against 90° and 180°.'
      }
    ],
    independentItems: [
      {
        id: 'p4_ang_i1',
        prompt: 'Facing North, you turn clockwise to face South. How many degrees did you turn?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '90°', isCorrect: false, misconceptionCode: 'quarter_vs_half_turn', misconceptionSummary: 'Treated opposite directions as a quarter-turn.', simulatedTutorNote: 'North to East is 90°; continuing to South is another 90°.' },
          { id: 'b', label: '180°', isCorrect: true, simulatedTutorNote: 'North to South is a straight half-turn: 180°.' },
          { id: 'c', label: '270°', isCorrect: false, misconceptionCode: 'quarter_vs_half_turn', misconceptionSummary: 'Counted three quarter-turns instead of two.', simulatedTutorNote: '270° clockwise from North points West.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: 'North to South clockwise is 2 right angles = 180°.',
        keyTakeaway: 'North–South and East–West are straight 180° lines.'
      }
    ],
    parentHomeActivity: {
      title: 'Clock Hand Angles',
      setting: 'Living room clock',
      steps: 'Spot 3:00 (90° right angle), 2:00 (acute), and 4:00 (obtuse) on an analogue clock face.'
    },
    commonMisconceptions: [
      { code: 'angle_type_swap', title: 'Swapping acute and obtuse labels', remediation: 'Compare corners directly against the square edge of a notebook (90°).' }
    ],
    initialReviewStatus: 'approved_published'
  },

  // ---------- P5 STANDARD ----------
  {
    id: 'p5s_bar_model_fractions',
    code: 'P5S-FD-01',
    title: 'Bar Models for Fraction Word Problems',
    level: 'P5',
    pathway: 'Standard',
    strand: 'Fractions & Decimals',
    estimatedMinutes: 15,
    prerequisites: ['p4_unlike_fractions'],
    summary: 'Translate comparison and remainder word problems into crisp Singapore bar models.',
    conceptSteps: [
      'Draw equal units first so every fractional share is visually transparent.',
      'Find the value of 1 unit by dividing the known total or difference by its unit count.',
      'Multiply 1 unit by the number of units the question asks for.'
    ],
    visual: {
      type: 'bar_model',
      caption: 'Adjust the number of units in Bar A and Bar B and the unit value to explore part–whole and comparison models.',
      defaultA: 3,
      defaultB: 5,
      defaultC: 12,
      labelA: 'Spent / Part A',
      labelB: 'Total / Part B',
      unit: 'SGD'
    },
    workedExample: {
      problem: 'Aisha spent 2/5 of her pocket money on books and had $18 left. How much did she have at first?',
      steps: [
        { title: 'Represent the whole', expression: '5 units = total', explanation: 'Denominator 5 tells us to draw 5 equal units.' },
        { title: 'Mark remaining units', expression: '5 − 2 = 3 units left = $18', explanation: 'The $18 represents the 3 unshaded units, NOT all 5 units.' },
        { title: 'Find 1 unit', expression: '1 unit = $18 ÷ 3 = $6', explanation: 'Each equal box is worth $6.' },
        { title: 'Find 5 units', expression: '5 × $6 = $30', explanation: 'She started with $30.' }
      ],
      finalAnswer: '$30'
    },
    guidedItems: [
      {
        id: 'p5s_bm_g1',
        prompt: 'Ben used 3/7 of his savings and had $32 left. How much did he have at first?',
        contextLabel: 'Bar model unit method',
        options: [
          { id: 'a', label: '$56', isCorrect: true, simulatedTutorNote: '4 remaining units = $32, so 1 unit = $8 and 7 units = $56.' },
          { id: 'b', label: '$74.67', isCorrect: false, misconceptionCode: 'divided_by_numerator', misconceptionSummary: 'Divided the remaining amount by the used numerator (3) instead of remaining units (4).', simulatedTutorNote: '$32 is what was LEFT, which matches 7 − 3 = 4 units, not the 3 units he used!' },
          { id: 'c', label: '$24', isCorrect: false, misconceptionCode: 'stopped_at_used_part', misconceptionSummary: 'Found the amount used (3 units) instead of the total (7 units).', simulatedTutorNote: '$24 is 3 units (the amount used). Check the question: "at first" means all 7 units.' }
        ],
        hints: [
          'Draw 7 equal units. Shade 3 units as used.',
          'How many units represent the $32 left? 7 − 3 = 4 units.',
          'If 4 units = $32, find 1 unit, then multiply by 7.'
        ],
        solutionSummary: '4 units = $32 -> 1 unit = $8 -> 7 units = $56.',
        keyTakeaway: 'Always match a dollar value to the exact number of units it represents.'
      }
    ],
    independentItems: [
      {
        id: 'p5s_bm_i1',
        prompt: 'After pouring out 2/5 of a bottle of juice, 450 ml remained. How much juice was in the bottle at first?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '675 ml', isCorrect: false, misconceptionCode: 'divided_by_numerator', misconceptionSummary: 'Divided by 2 instead of remaining 3 units.', simulatedTutorNote: '450 ml matches the remaining 3 units, not the 2 units poured out.' },
          { id: 'b', label: '750 ml', isCorrect: true, simulatedTutorNote: '3 units = 450 ml -> 1 unit = 150 ml -> 5 units = 750 ml.' },
          { id: 'c', label: '300 ml', isCorrect: false, misconceptionCode: 'stopped_at_used_part', misconceptionSummary: 'Reported the amount poured out instead of the original whole.', simulatedTutorNote: '300 ml is the 2 units poured out.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '3 units = 450 ml -> 1 unit = 150 ml -> 5 units = 750 ml.',
        keyTakeaway: 'Label both shaded and unshaded parts on your bar model.'
      }
    ],
    parentHomeActivity: {
      title: 'Budget Split Bar',
      setting: 'Weekend allowance chat',
      steps: 'Sketch a 5-box bar for a $20 outing budget. Shade 2 boxes for snacks and discuss what 1 box and the remaining 3 boxes are worth.'
    },
    commonMisconceptions: [
      { code: 'divided_by_numerator', title: 'Dividing the remainder by the used numerator', remediation: 'Always write the fraction remaining first (1 − 3/7 = 4/7) before finding 1 unit.' },
      { code: 'stopped_at_used_part', title: 'Stopping after finding one part instead of the whole', remediation: 'Place a question mark bracket directly over what the prompt asks for.' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p5s_ratio_basics',
    code: 'P5S-RP-01',
    title: 'Ratio Basics & Equivalent Ratios',
    level: 'P5',
    pathway: 'Standard',
    strand: 'Ratio & Percentage',
    estimatedMinutes: 14,
    prerequisites: ['p5s_bar_model_fractions'],
    summary: 'Compare two quantities in order and scale ratios proportionally.',
    conceptSteps: [
      'Ratio order matters: apples to oranges (2 : 3) is different from oranges to apples (3 : 2).',
      'Simplify ratios by dividing both terms by their greatest common factor.',
      'Scale both sides by the same multiplier when solving ratio word problems.'
    ],
    visual: {
      type: 'ratio_scaler',
      caption: 'Adjust base ratio A:B and scale factor to observe proportional growth.',
      defaultA: 2,
      defaultB: 3,
      defaultC: 3,
      labelA: 'Group A',
      labelB: 'Group B'
    },
    workedExample: {
      problem: 'The ratio of blue pens to red pens is 3 : 5. There are 24 blue pens. How many pens are there altogether?',
      steps: [
        { title: 'Map units to known count', expression: '3 units = 24 pens', explanation: 'Blue pens correspond to the first number (3).' },
        { title: 'Find 1 unit', expression: '1 unit = 24 ÷ 3 = 8 pens', explanation: 'Divide evenly across the 3 units.' },
        { title: 'Find total units', expression: '3 + 5 = 8 units -> 8 × 8 = 64', explanation: 'Add blue and red units before multiplying by 8.' }
      ],
      finalAnswer: '64 pens'
    },
    guidedItems: [
      {
        id: 'p5s_rat_g1',
        prompt: 'The ratio of boys to girls is 4 : 7. If there are 21 girls, how many boys are there?',
        contextLabel: 'Matching ratio order',
        options: [
          { id: 'a', label: '12', isCorrect: true, simulatedTutorNote: '7 units = 21 girls -> 1 unit = 3 -> 4 units = 12 boys.' },
          { id: 'b', label: '36.75', isCorrect: false, misconceptionCode: 'ratio_order_swap', misconceptionSummary: 'Matched girls (21) to the boys term (4) instead of 7.', simulatedTutorNote: 'Read order carefully: boys : girls = 4 : 7, so 21 girls matches 7 units.' },
          { id: 'c', label: '33', isCorrect: false, misconceptionCode: 'total_instead_of_part', misconceptionSummary: 'Found total students (11 units) instead of boys (4 units).', simulatedTutorNote: '33 is boys + girls together. The question asks only for boys.' }
        ],
        hints: [
          'Match the order: boys (4) : girls (7).',
          'So 7 units = 21 girls.',
          'Find 1 unit (21 ÷ 7), then multiply by 4.'
        ],
        solutionSummary: '1 unit = 21 ÷ 7 = 3 -> boys = 4 × 3 = 12.',
        keyTakeaway: 'Always label each number in a ratio with its word.'
      }
    ],
    independentItems: [
      {
        id: 'p5s_rat_i1',
        prompt: 'Simplify the ratio 12 : 18 to its simplest form.',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '6 : 9', isCorrect: false, misconceptionCode: 'not_fully_simplified', misconceptionSummary: 'Divided by 2 but stopped before simplest form.', simulatedTutorNote: '6 and 9 still share a common factor of 3!' },
          { id: 'b', label: '2 : 3', isCorrect: true, simulatedTutorNote: 'Dividing both by 6 gives 2 : 3.' },
          { id: 'c', label: '3 : 2', isCorrect: false, misconceptionCode: 'ratio_order_swap', misconceptionSummary: 'Reversed the order of the ratio.', simulatedTutorNote: 'Keep the smaller quantity first: 12 : 18 = 2 : 3.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: 'Divide both terms by 6: 12 : 18 = 2 : 3.',
        keyTakeaway: 'Check if the final terms still share any factor greater than 1.'
      }
    ],
    parentHomeActivity: {
      title: 'Bandung Drink Mixer',
      setting: 'Kitchen counter',
      steps: 'Mix syrup and water in a 1 : 4 ratio. If you use 2 tablespoons of syrup, ask how many tablespoons of water keep the same taste.'
    },
    commonMisconceptions: [
      { code: 'ratio_order_swap', title: 'Swapping ratio order', remediation: 'Write letters directly above each number (B : G = 4 : 7).' },
      { code: 'not_fully_simplified', title: 'Leaving a ratio only partially simplified', remediation: 'Always ask: "Can both numbers still be divided by 2, 3, or 5?"' }
    ],
    initialReviewStatus: 'in_review'
  },
  {
    id: 'p5s_percentage_qty',
    code: 'P5S-RP-02',
    title: 'Percentage of a Quantity',
    level: 'P5',
    pathway: 'Standard',
    strand: 'Ratio & Percentage',
    estimatedMinutes: 14,
    prerequisites: ['p5s_ratio_basics'],
    summary: 'Connect percentages, fractions out of 100, and real-world savings or discounts.',
    conceptSteps: [
      'Per cent means "out of 100": 25% = 25/100 = 1/4.',
      'To find 20% of $80, find 10% first ($8) and double it ($16), or calculate 20/100 × 80.',
      '100% always represents the original whole.'
    ],
    visual: {
      type: 'percent_grid',
      caption: 'Slide the percentage to see the exact shaded portion of a 100-square grid and its fraction equivalent.',
      defaultA: 25,
      defaultB: 80,
      labelA: 'Percentage',
      labelB: 'Whole amount',
      unit: 'SGD'
    },
    workedExample: {
      problem: 'A backpack costs $80. During a sale, there is a 20% discount. How much is the discount?',
      steps: [
        { title: 'Express 100%', expression: '100% = $80', explanation: 'The original price is always 100%.' },
        { title: 'Find 10%', expression: '10% = $80 ÷ 10 = $8', explanation: 'Divide by 10 to find a clean mental benchmark.' },
        { title: 'Double for 20%', expression: '20% = 2 × $8 = $16', explanation: 'The discount amount is $16.' }
      ],
      finalAnswer: '$16 discount'
    },
    guidedItems: [
      {
        id: 'p5s_pct_g1',
        prompt: 'What is 25% of 120?',
        contextLabel: 'Benchmark percentage',
        options: [
          { id: 'a', label: '25', isCorrect: false, misconceptionCode: 'percent_as_raw_value', misconceptionSummary: 'Treated 25% as the number 25 regardless of the whole.', simulatedTutorNote: '25% equals 25 only when the whole is 100. Here the whole is 120.' },
          { id: 'b', label: '30', isCorrect: true, simulatedTutorNote: '25% is 1/4, and 1/4 of 120 is 30.' },
          { id: 'c', label: '48', isCorrect: false, misconceptionCode: 'wrong_fraction_benchmark', misconceptionSummary: 'Used 2/5 (40%) instead of 1/4 (25%).', simulatedTutorNote: '25 out of 100 simplifies to 1/4, not 2/5.' }
        ],
        hints: [
          'Convert 25% to a fraction in simplest form.',
          '25/100 = 1/4.',
          'Find 120 ÷ 4.'
        ],
        solutionSummary: '25% of 120 = 1/4 × 120 = 30.',
        keyTakeaway: 'Benchmark percentages (10%, 25%, 50%) turn tough problems into quick division.'
      }
    ],
    independentItems: [
      {
        id: 'p5s_pct_i1',
        prompt: 'In a box of 200 beads, 15% are green. How many green beads are there?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '15', isCorrect: false, misconceptionCode: 'percent_as_raw_value', misconceptionSummary: 'Treated 15% as 15 instead of 15 per 100.', simulatedTutorNote: 'There are 200 beads (two groups of 100), so 15% must be doubled!' },
          { id: 'b', label: '30', isCorrect: true, simulatedTutorNote: '15 per 100 × 2 = 30 green beads.' },
          { id: 'c', label: '45', isCorrect: false, misconceptionCode: 'wrong_fraction_benchmark', misconceptionSummary: 'Miscalculated 10% + 5%.', simulatedTutorNote: '10% of 200 is 20, and 5% of 200 is 10. Add 20 + 10.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '15/100 × 200 = 30 green beads.',
        keyTakeaway: 'Per cent means out of every 100.'
      }
    ],
    parentHomeActivity: {
      title: 'Supermarket Sale Estimate',
      setting: 'NTUC or local shop',
      steps: 'Spot a 10% or 20% discount sign and work out 10% mentally first before checking the discounted price tag.'
    },
    commonMisconceptions: [
      { code: 'percent_as_raw_value', title: 'Treating % as a fixed count regardless of the whole', remediation: 'Always ask: "Out of 100, and how many 100s do we have?"' }
    ],
    initialReviewStatus: 'approved_published'
  },

  // ---------- P5 FOUNDATION ----------
  {
    id: 'p5f_equiv_frac_ops',
    code: 'P5F-FD-01',
    title: 'Everyday Fractions (Foundation)',
    level: 'P5',
    pathway: 'Foundation',
    strand: 'Fractions & Decimals',
    estimatedMinutes: 10,
    prerequisites: ['p3_equiv_fractions'],
    summary: 'Add and subtract familiar fractions with gentle visual strip support.',
    conceptSteps: [
      'Focus on friendly denominators like 2, 4, 5, 8, and 10.',
      'Convert the smaller denominator so both strips have identical block sizes.',
      'Read your final answer clearly and check whether it is less than or more than 1.'
    ],
    visual: {
      type: 'fraction_strips',
      caption: 'Slide the shaded parts to combine halves, quarters, and eighths visually.',
      defaultA: 1,
      defaultB: 2,
      defaultC: 8,
      labelA: 'Shaded parts',
      labelB: 'Denominator A'
    },
    workedExample: {
      problem: 'Add 1/2 + 3/8 using fraction strips.',
      steps: [
        { title: 'Change 1/2 into eighths', expression: '1/2 = 4/8', explanation: 'Four eighths fill the exact same half-strip.' },
        { title: 'Combine the eighths', expression: '4/8 + 3/8 = 7/8', explanation: 'Add 4 and 3 on top; keep 8 on the bottom.' }
      ],
      finalAnswer: '7/8'
    },
    guidedItems: [
      {
        id: 'p5f_ef_g1',
        prompt: 'What is 1/5 + 2/10?',
        contextLabel: 'Foundation scaffolded practice',
        options: [
          { id: 'a', label: '3/15', isCorrect: false, misconceptionCode: 'add_denominators', misconceptionSummary: 'Added denominators directly.', simulatedTutorNote: 'Keep the slice size equal! Change 1/5 into tenths first.' },
          { id: 'b', label: '4/10 (or 2/5)', isCorrect: true, simulatedTutorNote: '1/5 = 2/10, and 2/10 + 2/10 = 4/10 = 2/5.' },
          { id: 'c', label: '3/10', isCorrect: false, misconceptionCode: 'forgot_to_scale_num', misconceptionSummary: 'Forgot to multiply numerator by 2.', simulatedTutorNote: 'When fifths turn into tenths (×2), 1 fifth becomes 2 tenths.' }
        ],
        hints: [
          'How many tenths are equal to 1/5?',
          '1/5 = 2/10.',
          'Add 2/10 + 2/10.'
        ],
        solutionSummary: '2/10 + 2/10 = 4/10 = 2/5.',
        keyTakeaway: 'Step one is always matching the bottom numbers.'
      }
    ],
    independentItems: [
      {
        id: 'p5f_ef_i1',
        prompt: 'Find 3/4 − 1/8.',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '5/8', isCorrect: true, simulatedTutorNote: '3/4 = 6/8. Subtract 1/8 to get 5/8.' },
          { id: 'b', label: '2/4', isCorrect: false, misconceptionCode: 'add_denominators', misconceptionSummary: 'Subtracted denominators straight across.', simulatedTutorNote: 'Change 3/4 to 6/8 first before subtracting 1/8.' },
          { id: 'c', label: '2/8', isCorrect: false, misconceptionCode: 'forgot_to_scale_num', misconceptionSummary: 'Did not double the numerator when converting 3/4 to eighths.', simulatedTutorNote: '3 × 2 = 6, so 3/4 = 6/8.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '6/8 − 1/8 = 5/8.',
        keyTakeaway: 'Slow, visual conversions prevent careless fraction errors.'
      }
    ],
    parentHomeActivity: {
      title: 'Pizza Slice Halving',
      setting: 'Mealtime',
      steps: 'Cut a tortilla or pancake into 4 quarters, then slice each quarter in half to show visually why 1/4 = 2/8.'
    },
    commonMisconceptions: [
      { code: 'add_denominators', title: 'Adding bottom numbers directly', remediation: 'Always draw a quick rectangle strip split into the larger denominator first.' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p5f_perimeter_area_simple',
    code: 'P5F-MG-01',
    title: 'Area & Perimeter of Single Figures (Foundation)',
    level: 'P5',
    pathway: 'Foundation',
    strand: 'Measurement & Geometry',
    estimatedMinutes: 10,
    prerequisites: ['p3_area_perimeter'],
    summary: 'Build calm fluency telling perimeter apart from area on everyday shapes.',
    conceptSteps: [
      'Highlight the outside border in one colour to see perimeter clearly.',
      'Shade the inside squares to see area clearly.',
      'Write the unit beside every answer: cm or m for perimeter, cm² or m² for area.'
    ],
    visual: {
      type: 'area_grid',
      caption: 'Explore rectangles and squares to reinforce inside squares vs outer border.',
      defaultA: 5,
      defaultB: 3,
      labelA: 'Length',
      labelB: 'Breadth',
      unit: 'm'
    },
    workedExample: {
      problem: 'A small herb box is 4 m long and 2 m wide. How much wood edging is needed around it?',
      steps: [
        { title: 'Recognise edging = perimeter', expression: 'Around the outside', explanation: 'Wood edging sits along all four borders.' },
        { title: 'Add all four sides', expression: '4 + 2 + 4 + 2 = 12 m', explanation: 'Check two long sides and two short sides.' }
      ],
      finalAnswer: '12 m'
    },
    guidedItems: [
      {
        id: 'p5f_pa_g1',
        prompt: 'A towel is 90 cm long and 50 cm wide. Which expression finds its AREA?',
        contextLabel: 'Choosing the right formula',
        options: [
          { id: 'a', label: '90 + 50 + 90 + 50', isCorrect: false, misconceptionCode: 'perimeter_vs_area', misconceptionSummary: 'Picked the perimeter formula instead of area.', simulatedTutorNote: 'Adding all four sides finds the border (perimeter), not the cloth area inside.' },
          { id: 'b', label: '90 × 50', isCorrect: true, simulatedTutorNote: 'Length × breadth finds the surface area.' },
          { id: 'c', label: '90 + 50', isCorrect: false, misconceptionCode: 'half_perimeter', misconceptionSummary: 'Added two sides instead of multiplying.', simulatedTutorNote: 'Adding length and breadth gives half the perimeter.' }
        ],
        hints: [
          'Area asks how much flat surface is covered.',
          'Multiply the length by the breadth.',
          'Look for the × sign.'
        ],
        solutionSummary: 'Area = 90 × 50 = 4,500 cm².',
        keyTakeaway: 'Decide "border" or "surface" before picking + or ×.'
      }
    ],
    independentItems: [
      {
        id: 'p5f_pa_i1',
        prompt: 'A rectangle has length 8 m and breadth 3 m. What is its perimeter?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '11 m', isCorrect: false, misconceptionCode: 'half_perimeter', misconceptionSummary: 'Forgot the opposite two sides.', simulatedTutorNote: '8 + 3 is only two sides of the rectangle.' },
          { id: 'b', label: '22 m', isCorrect: true, simulatedTutorNote: '8 + 3 + 8 + 3 = 22 m.' },
          { id: 'c', label: '24 m', isCorrect: false, misconceptionCode: 'perimeter_vs_area', misconceptionSummary: 'Computed area instead of perimeter.', simulatedTutorNote: '8 × 3 = 24 m² is the area inside.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: 'Perimeter = 2 × (8 + 3) = 22 m.',
        keyTakeaway: 'Four sides for every rectangle.'
      }
    ],
    parentHomeActivity: {
      title: 'Tablecloth vs Lace Border',
      setting: 'Dining table',
      steps: 'Ask whether lace edging around a table needs perimeter or area, and whether a plastic table cover needs perimeter or area.'
    },
    commonMisconceptions: [
      { code: 'perimeter_vs_area', title: 'Mixing up perimeter and area', remediation: 'Always ask: "Am I walking around it or painting the inside?"' }
    ],
    initialReviewStatus: 'draft'
  },

  // ---------- P6 STANDARD ----------
  {
    id: 'p6s_algebra_intro',
    code: 'P6S-AL-01',
    title: 'Algebraic Expressions & Balance',
    level: 'P6',
    pathway: 'Standard',
    strand: 'Algebra',
    estimatedMinutes: 15,
    prerequisites: ['p5s_bar_model_fractions'],
    summary: 'Write simple expressions with an unknown letter and solve by keeping both sides balanced.',
    conceptSteps: [
      'A letter like y stands for an unknown number, just like a mystery box in a bar model.',
      'To keep an equation balanced, whatever you add or subtract on one side, do to the other.',
      'Substitute your answer back in to check that both sides match.'
    ],
    visual: {
      type: 'algebra_balance',
      caption: 'Adjust the mystery box value y and constant to keep the balance scale level.',
      defaultA: 4,
      defaultB: 3,
      defaultC: 11,
      labelA: 'Mystery value (y)',
      labelB: 'Extra weights'
    },
    workedExample: {
      problem: 'If 2y + 3 = 11, find the value of y.',
      steps: [
        { title: 'Subtract 3 from both sides', expression: '2y = 11 − 3 = 8', explanation: 'Remove the extra 3 units to keep the scale balanced.' },
        { title: 'Divide both sides by 2', expression: 'y = 8 ÷ 2 = 4', explanation: 'Split 8 evenly between the 2 mystery boxes.' },
        { title: 'Check by substituting', expression: '2(4) + 3 = 11', explanation: 'Left side equals right side.' }
      ],
      finalAnswer: 'y = 4'
    },
    guidedItems: [
      {
        id: 'p6s_alg_g1',
        prompt: 'Solve for m: 3m + 4 = 19',
        contextLabel: 'Balanced equations',
        options: [
          { id: 'a', label: 'm = 5', isCorrect: true, simulatedTutorNote: 'Subtract 4 to get 3m = 15, then divide by 3: m = 5.' },
          { id: 'b', label: 'm = 7', isCorrect: false, misconceptionCode: 'added_instead_of_sub', misconceptionSummary: 'Added 4 instead of subtracting 4 when isolating the unknown.', simulatedTutorNote: 'To undo +4 on the left side, subtract 4 from 19 (not add 4).' },
          { id: 'c', label: 'm = 15', isCorrect: false, misconceptionCode: 'forgot_to_divide_coeff', misconceptionSummary: 'Stopped at 3m = 15 without dividing by 3.', simulatedTutorNote: '15 is the value of 3m (three boxes), so divide by 3 for one m.' }
        ],
        hints: [
          'First remove +4 from both sides.',
          'Now 3m = 15.',
          'Share 15 equally among 3 m-boxes.'
        ],
        solutionSummary: '3m = 15 -> m = 5.',
        keyTakeaway: 'Undo addition/subtraction first, then divide by the coefficient.'
      }
    ],
    independentItems: [
      {
        id: 'p6s_alg_i1',
        prompt: 'Nadia has k stickers. Her brother has 4 more than twice her stickers. Which expression shows her brother’s stickers?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '2k + 4', isCorrect: true, simulatedTutorNote: 'Twice k is 2k, plus 4 more is 2k + 4.' },
          { id: 'b', label: 'k + 6', isCorrect: false, misconceptionCode: 'confused_twice_with_plus2', misconceptionSummary: 'Replaced "twice k" (2k) with k + 2.', simulatedTutorNote: '"Twice" means multiply by 2 (2k), not add 2.' },
          { id: 'c', label: '2(k + 4)', isCorrect: false, misconceptionCode: 'order_of_operations_wording', misconceptionSummary: 'Added 4 before multiplying by 2.', simulatedTutorNote: 'Read carefully: 4 more than (twice k), so multiply by 2 first.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: 'Brother’s stickers = 2k + 4.',
        keyTakeaway: 'Check wording by plugging in a test number like k = 5.'
      }
    ],
    parentHomeActivity: {
      title: 'Mystery Packet Balance',
      setting: 'Study table',
      steps: 'Put the same number of coins in two small envelopes plus 3 loose coins. State the total and work backwards together to discover how many are inside one envelope.'
    },
    commonMisconceptions: [
      { code: 'added_instead_of_sub', title: 'Doing the same operation instead of inverse', remediation: 'Connect equations to a two-pan balance scale — removing 4 from one pan requires removing 4 from the other.' },
      { code: 'forgot_to_divide_coeff', title: 'Stopping at 3m instead of finding 1m', remediation: 'Substitute the final value back into the original equation to verify.' }
    ],
    initialReviewStatus: 'approved_published'
  },
  {
    id: 'p6s_frp_connect',
    code: 'P6S-RP-01',
    title: 'Connecting Fractions, Ratio & Percentage',
    level: 'P6',
    pathway: 'Standard',
    strand: 'Ratio & Percentage',
    estimatedMinutes: 15,
    prerequisites: ['p5s_percentage_qty'],
    summary: 'Switch fluidly between fraction, ratio, and percentage representations of the same problem.',
    conceptSteps: [
      'A ratio of 2 : 3 means 5 equal parts altogether, so the first part is 2/5 or 40%.',
      'Percentages out of 100 simplify to clean ratios and fractions.',
      'Choose the representation that makes your calculation easiest.'
    ],
    visual: {
      type: 'percent_grid',
      caption: 'See the exact same proportion expressed as a percentage, fraction, and out-of-whole value.',
      defaultA: 40,
      defaultB: 150,
      labelA: 'Share %',
      labelB: 'Total quantity',
      unit: 'items'
    },
    workedExample: {
      problem: 'In a class, 35% of the pupils walk to school and the rest take a bus. What is the ratio of walkers to bus riders?',
      steps: [
        { title: 'Find bus rider %', expression: '100% − 35% = 65%', explanation: 'Both groups together make 100%.' },
        { title: 'Write as a ratio', expression: '35 : 65', explanation: 'Match order: walkers first, bus riders second.' },
        { title: 'Simplify by 5', expression: '7 : 13', explanation: 'Divide both terms by 5.' }
      ],
      finalAnswer: '7 : 13'
    },
    guidedItems: [
      {
        id: 'p6s_frp_g1',
        prompt: 'The ratio of cats to dogs at a shelter is 3 : 2. What percentage of the animals are cats?',
        contextLabel: 'Part-to-whole conversion',
        options: [
          { id: 'a', label: '60%', isCorrect: true, simulatedTutorNote: 'Cats are 3 out of 5 total parts = 3/5 = 60%.' },
          { id: 'b', label: '30%', isCorrect: false, misconceptionCode: 'ratio_term_as_percent', misconceptionSummary: 'Read the ratio term 3 directly as 30% without dividing by total parts (5).', simulatedTutorNote: 'Check the total parts: 3 + 2 = 5 parts altogether, not 10.' },
          { id: 'c', label: '150%', isCorrect: false, misconceptionCode: 'part_to_part_not_whole', misconceptionSummary: 'Divided cats by dogs (3 ÷ 2) instead of total animals (3 ÷ 5).', simulatedTutorNote: 'The question asks what percentage of ALL animals are cats, so divide by 3 + 2 = 5.' }
        ],
        hints: [
          'Find total ratio parts first: 3 + 2 = 5.',
          'Write cats as a fraction of the total: 3/5.',
          'Convert 3/5 into a percentage out of 100.'
        ],
        solutionSummary: '3/(3 + 2) = 3/5 = 60%.',
        keyTakeaway: 'Ratio compares part-to-part; fraction and percentage usually compare part-to-whole.'
      }
    ],
    independentItems: [
      {
        id: 'p6s_frp_i1',
        prompt: '60% of the books on a shelf are fiction and the rest are non-fiction. What is the ratio of fiction to non-fiction?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '3 : 5', isCorrect: false, misconceptionCode: 'part_to_whole_instead_of_part', misconceptionSummary: 'Gave fiction : total instead of fiction : non-fiction.', simulatedTutorNote: 'Non-fiction is 40% (100 − 60), so compare 60 : 40.' },
          { id: 'b', label: '3 : 2', isCorrect: true, simulatedTutorNote: '60% : 40% simplifies to 3 : 2.' },
          { id: 'c', label: '2 : 3', isCorrect: false, misconceptionCode: 'ratio_order_swap', misconceptionSummary: 'Reversed fiction and non-fiction order.', simulatedTutorNote: 'Fiction (60%) is listed first, so the larger term comes first.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '60 : 40 = 3 : 2.',
        keyTakeaway: 'Double-check whether the ratio asks for part : part or part : total.'
      }
    ],
    parentHomeActivity: {
      title: 'Book Shelf Proportions',
      setting: 'Home bookshelf',
      steps: 'Pick 10 books and sort them into two groups (e.g., English vs Mother Tongue). Describe the exact same split as a fraction, ratio, and percentage.'
    },
    commonMisconceptions: [
      { code: 'part_to_part_not_whole', title: 'Confusing part-to-part with part-to-whole', remediation: 'Always write the sum of all ratio units beside the ratio first.' }
    ],
    initialReviewStatus: 'changes_requested'
  },

  // ---------- P6 FOUNDATION ----------
  {
    id: 'p6f_percent_discount',
    code: 'P6F-RP-01',
    title: 'Everyday Discounts & GST Basics (Foundation)',
    level: 'P6',
    pathway: 'Foundation',
    strand: 'Ratio & Percentage',
    estimatedMinutes: 12,
    prerequisites: ['p5f_equiv_frac_ops'],
    summary: 'Calculate simple 10%, 20%, and 50% discounts step by step in Singapore dollar contexts.',
    conceptSteps: [
      'Original price is always 100%.',
      'To find the price AFTER a discount, subtract the discount amount from the original price.',
      'Finding 10% by dividing by 10 makes almost any sale price manageable.'
    ],
    visual: {
      type: 'percent_grid',
      caption: 'Adjust the discount percentage and original price to see both the savings and final price.',
      defaultA: 20,
      defaultB: 50,
      labelA: 'Discount %',
      labelB: 'Original price',
      unit: 'SGD'
    },
    workedExample: {
      problem: 'A pair of school shoes costs $40. It is sold at a 10% discount. How much do you pay?',
      steps: [
        { title: 'Find 10% discount', expression: '10% of $40 = $40 ÷ 10 = $4', explanation: 'Move the decimal point one place left.' },
        { title: 'Subtract from original price', expression: '$40 − $4 = $36', explanation: 'Pay the original price minus the discount.' }
      ],
      finalAnswer: '$36'
    },
    guidedItems: [
      {
        id: 'p6f_pd_g1',
        prompt: 'A water bottle costs $30. There is a 20% discount. How much do you pay after the discount?',
        contextLabel: 'Sale price check',
        options: [
          { id: 'a', label: '$6', isCorrect: false, misconceptionCode: 'stopped_at_discount', misconceptionSummary: 'Stopped after finding the discount amount instead of final price.', simulatedTutorNote: '$6 is the discount saved! Subtract $6 from $30 to find what you pay.' },
          { id: 'b', label: '$24', isCorrect: true, simulatedTutorNote: '10% = $3, 20% = $6 discount. $30 − $6 = $24.' },
          { id: 'c', label: '$36', isCorrect: false, misconceptionCode: 'added_discount', misconceptionSummary: 'Added the discount instead of subtracting.', simulatedTutorNote: 'A discount makes the price lower, not higher!' }
        ],
        hints: [
          'First find 10% of $30 ($30 ÷ 10).',
          'Double that to find the 20% discount ($6).',
          'Subtract the discount from $30.'
        ],
        solutionSummary: 'Discount = $6 -> Final price = $30 − $6 = $24.',
        keyTakeaway: 'Read whether the question asks for the discount OR the final price.'
      }
    ],
    independentItems: [
      {
        id: 'p6f_pd_i1',
        prompt: 'A notebook set costs $20. It is on sale for 50% off. What is the sale price?',
        contextLabel: 'Independent check',
        options: [
          { id: 'a', label: '$10', isCorrect: true, simulatedTutorNote: '50% is half of $20, which is $10.' },
          { id: 'b', label: '$15', isCorrect: false, misconceptionCode: 'wrong_fraction_benchmark', misconceptionSummary: 'Subtracted 25% instead of 50%.', simulatedTutorNote: '50% means exactly half.' },
          { id: 'c', label: '$30', isCorrect: false, misconceptionCode: 'added_discount', misconceptionSummary: 'Added instead of subtracting.', simulatedTutorNote: '50% off means paying half price.' }
        ],
        hints: ['Independent check — no hints available.', 'Independent check — no hints available.', 'Independent check — no hints available.'],
        solutionSummary: '50% of $20 = $10 off -> Pay $10.',
        keyTakeaway: '50% off always equals half price.'
      }
    ],
    parentHomeActivity: {
      title: 'Receipt Discount Check',
      setting: 'Local mall or grocery trip',
      steps: 'Pick a simple $20 or $50 item on sale. Practise asking two separate questions: "How much did we save?" and "How much do we pay?"'
    },
    commonMisconceptions: [
      { code: 'stopped_at_discount', title: 'Reporting discount amount as the final price', remediation: 'Always write two lines: Discount = ... and Final Price = Original − Discount.' }
    ],
    initialReviewStatus: 'in_review'
  }
];

const LEGACY_MAPPED_OBJECTIVES: LearningObjective[] = RAW_CURRICULUM_OBJECTIVES.map((raw) => {
  const enrich = OBJECTIVE_ENRICHMENTS[raw.id];
  const prov = EXISTING_OBJECTIVE_PROVENANCE[raw.id];
  const stemAllowedFrom = (prompt: string): string[] =>
    Array.from(new Set(prompt.match(/\b\d+(?:\.\d+)?\b/g) ?? []));

  const guidedItems: PracticeItem[] = raw.guidedItems.map((it, idx) => {
    const correctOpt = it.options.find((o) => o.isCorrect);
    const interactionType = enrich?.guidedInteraction ?? 'single_choice';
    const canonical =
      interactionType === 'single_choice'
        ? correctOpt?.label ?? enrich?.guidedCanonical ?? ''
        : enrich?.guidedCanonical ?? correctOpt?.label ?? '';
    const miscByCode: Record<string, string> = {};
    for (const o of it.options) {
      if (o.misconceptionCode && o.simulatedTutorNote) {
        miscByCode[o.misconceptionCode] = o.simulatedTutorNote;
      }
    }
    return {
      ...it,
      taskVersionId: `${it.id}_v1.0`,
      variantFamilyId: `fam_${raw.id}_guided_${idx + 1}`,
      purpose: 'guided_practice',
      interactionType,
      unitLabel: enrich?.guidedUnit,
      inputPlaceholder:
        interactionType === 'fraction_input'
          ? 'e.g. 3/4'
          : enrich?.guidedCanonical?.includes(':')
          ? 'e.g. 2:3'
          : 'Enter number',
      hintLadder: enrich?.guidedHints ?? {
        L0: it.hints[0],
        L1: it.hints[0],
        L2: it.hints[1],
        L3: it.hints[2],
        L4: it.solutionSummary,
      },
      evaluator: {
        evaluatorId: `eval_${it.id}`,
        evaluatorVersion: '1.0',
        evaluatorType:
          interactionType === 'single_choice'
            ? 'exact_choice'
            : interactionType === 'fraction_input'
            ? 'deterministic_fraction'
            : 'deterministic_numeric',
        canonicalAnswer: canonical,
        acceptedEquivalents:
          interactionType === 'single_choice' && enrich?.guidedCanonical
            ? [enrich.guidedCanonical, correctOpt?.label ?? ''].filter(Boolean)
            : undefined,
        unit: enrich?.guidedUnit,
        allowEquivalentForms: enrich?.guidedAllowEquiv ?? true,
        requireSimplified: enrich?.guidedRequireSimplified ?? false,
        stemAllowedNumbers: stemAllowedFrom(it.prompt),
      },
      difficulty: enrich?.difficultyVector ?? {
        numberComplexity: 2,
        steps: 1,
        abstraction: 2,
        representation: 2,
        contextFamiliarity: 1,
        reasoningDemand: 2,
        languageLoad: 1,
        scaffolding: 2,
        transferDemand: 1,
      },
      slpDimensions: enrich?.slpDimensions ?? ['conceptual_understanding', 'procedural_fluency'],
      misconceptionHintsByCode: miscByCode,
    };
  });

  const independentItems: PracticeItem[] = raw.independentItems.map((it, idx) => {
    const correctOpt = it.options.find((o) => o.isCorrect);
    const interactionType = enrich?.indInteraction ?? 'single_choice';
    const canonical =
      interactionType === 'single_choice'
        ? correctOpt?.label ?? enrich?.indCanonical ?? ''
        : enrich?.indCanonical ?? correctOpt?.label ?? '';
    const miscByCode: Record<string, string> = {};
    for (const o of it.options) {
      if (o.misconceptionCode && o.simulatedTutorNote) {
        miscByCode[o.misconceptionCode] = o.simulatedTutorNote;
      }
    }
    return {
      ...it,
      taskVersionId: `${it.id}_v1.0`,
      variantFamilyId: `fam_${raw.id}_ind_${idx + 1}`,
      purpose: 'independent_check',
      interactionType,
      unitLabel: enrich?.indUnit,
      inputPlaceholder:
        interactionType === 'fraction_input'
          ? 'e.g. 3/5'
          : enrich?.indCanonical?.includes(':')
          ? 'e.g. 2:3'
          : 'Enter number',
      hintLadder: enrich?.indHints ?? {
        L0: 'Independent check — take a calm moment to read what is asked.',
        L1: 'Recall the visual model from the lesson.',
        L2: 'Check each step before entering your answer.',
        L3: 'Verify your units and whether simplification is asked.',
        L4: it.solutionSummary,
      },
      evaluator: {
        evaluatorId: `eval_${it.id}`,
        evaluatorVersion: '1.0',
        evaluatorType:
          interactionType === 'single_choice'
            ? 'exact_choice'
            : interactionType === 'fraction_input'
            ? 'deterministic_fraction'
            : 'deterministic_numeric',
        canonicalAnswer: canonical,
        acceptedEquivalents:
          interactionType === 'single_choice' && enrich?.indCanonical
            ? [enrich.indCanonical, correctOpt?.label ?? ''].filter(Boolean)
            : undefined,
        unit: enrich?.indUnit,
        allowEquivalentForms: enrich?.indAllowEquiv ?? true,
        requireSimplified: enrich?.indRequireSimplified ?? false,
        stemAllowedNumbers: stemAllowedFrom(it.prompt),
      },
      difficulty: enrich?.difficultyVector ?? {
        numberComplexity: 2,
        steps: 2,
        abstraction: 2,
        representation: 2,
        contextFamiliarity: 2,
        reasoningDemand: 2,
        languageLoad: 2,
        scaffolding: 4,
        transferDemand: 2,
      },
      slpDimensions: enrich?.slpDimensions ?? ['procedural_fluency', 'self_monitoring'],
      misconceptionHintsByCode: miscByCode,
    };
  });

  const transferItem: PracticeItem | undefined = enrich
    ? {
        id: `${raw.id}_transfer_1`,
        taskVersionId: `${raw.id}_transfer_1_v1.0`,
        variantFamilyId: `fam_${raw.id}_transfer`,
        purpose: 'transfer',
        interactionType: enrich.transferInteraction,
        prompt: enrich.transferPrompt,
        contextLabel: 'New context application',
        unitLabel: enrich.transferUnit,
        inputPlaceholder:
          enrich.transferInteraction === 'fraction_input'
            ? 'e.g. 3/8'
            : enrich.transferAnswer.includes(':')
            ? 'e.g. 1:3'
            : 'Enter number',
        options: [],
        hints: [
          'Spot what matches the lesson idea inside this new story.',
          'Draw or picture the parts before calculating.',
          'Check that your answer uses the requested unit or format.',
        ],
        hintLadder: {
          L0: 'Notice how this new story uses the same underlying idea from the lesson.',
          L1: 'Identify the whole, known part, or relationship before picking an operation.',
          L2: 'Set up the same model you practised, with the new values from this prompt.',
          L3: 'Compute calmly and double-check that your answer fits the question asked.',
          L4: enrich.transferSolution,
        },
        evaluator: {
          evaluatorId: `eval_${raw.id}_transfer_1`,
          evaluatorVersion: '1.0',
          evaluatorType:
            enrich.transferInteraction === 'fraction_input'
              ? 'deterministic_fraction'
              : 'deterministic_numeric',
          canonicalAnswer: enrich.transferAnswer,
          unit: enrich.transferUnit,
          allowEquivalentForms: true,
          stemAllowedNumbers: stemAllowedFrom(enrich.transferPrompt),
        },
        difficulty: {
          ...enrich.difficultyVector,
          contextFamiliarity: Math.min(4, enrich.difficultyVector.contextFamiliarity + 1) as 1 | 2 | 3 | 4,
          transferDemand: Math.min(4, enrich.difficultyVector.transferDemand + 1) as 1 | 2 | 3 | 4,
          scaffolding: 4,
        },
        slpDimensions: Array.from(new Set([...enrich.slpDimensions, 'transfer_of_learning'])),
        solutionSummary: enrich.transferSolution,
        keyTakeaway: enrich.transferTakeaway,
        isTransferVariant: true,
      }
    : undefined;

  const retentionItem: PracticeItem | undefined = enrich
    ? {
        id: `${raw.id}_retention_1`,
        taskVersionId: `${raw.id}_retention_1_v1.0`,
        variantFamilyId: `fam_${raw.id}_retention`,
        purpose: 'retention_check',
        interactionType: enrich.retentionInteraction,
        prompt: enrich.retentionPrompt,
        contextLabel: 'Quick revisit',
        unitLabel: enrich.retentionUnit,
        inputPlaceholder:
          enrich.retentionInteraction === 'fraction_input'
            ? 'e.g. 2/3'
            : enrich.retentionAnswer.includes(':')
            ? 'e.g. 2:3'
            : 'Enter number',
        options: [],
        hints: [
          'Pause and recall the core idea from earlier.',
          'Take a steady step-by-step approach.',
          'Check your answer against the question.',
        ],
        hintLadder: {
          L0: 'Take a quiet second to recall the rule or visual model we used before.',
          L1: 'Check the relationship carefully before writing the final value.',
          L2: 'Do one small step at a time and check the units.',
          L3: 'Compare your result to see if it looks sensible for the question.',
          L4: enrich.retentionSolution,
        },
        evaluator: {
          evaluatorId: `eval_${raw.id}_retention_1`,
          evaluatorVersion: '1.0',
          evaluatorType:
            enrich.retentionInteraction === 'fraction_input'
              ? 'deterministic_fraction'
              : 'deterministic_numeric',
          canonicalAnswer: enrich.retentionAnswer,
          unit: enrich.retentionUnit,
          allowEquivalentForms: true,
          stemAllowedNumbers: stemAllowedFrom(enrich.retentionPrompt),
        },
        difficulty: {
          ...enrich.difficultyVector,
          steps: 1,
          scaffolding: 4,
        },
        slpDimensions: Array.from(new Set([...enrich.slpDimensions, 'knowledge_retention'])),
        solutionSummary: enrich.retentionSolution,
        keyTakeaway: 'Revisits strengthen memory over time without pressure.',
        isRetentionVariant: true,
      }
    : undefined;

  return {
    ...raw,
    version: '1.0',
    sourceId: prov ? MOE_SYLLABUS_SOURCE_ID : 'src_moe_math_2021',
    sourceMappingNote: prov
      ? `Mapped to Oct 2025 MOE Primary Mathematics Syllabus (${prov.officialSyllabusRef}, p. ${prov.officialPdfPage}). Original/demo instructional content — NOT MOE-approved or educator-validated.`
      : 'Synthetic demonstration mapping inspired by Singapore Primary Mathematics topics; unverified against official MOE syllabus wording.',
    ...(prov
      ? {
          moeStrand: prov.moeStrand,
          moeSubStrand: prov.moeSubStrand,
          officialTopicId: prov.officialTopicId,
          officialSyllabusRef: prov.officialSyllabusRef,
          officialPdfPage: prov.officialPdfPage,
          contentOrigin: prov.contentOrigin,
          scopeNote: prov.scopeNote,
        }
      : { contentOrigin: 'temp_demo' as const }),
    topic: enrich?.topic ?? defaultTopicForStrand(raw.strand),
    subtopic: enrich?.subtopic ?? raw.title,
    knowledgeComponents: enrich?.knowledgeComponents ?? [raw.summary],
    skills: enrich?.skills ?? ['Apply lesson strategy calmly'],
    observableCompetency: enrich?.observableCompetency ?? raw.summary,
    slpDimensions: enrich?.slpDimensions ?? ['conceptual_understanding', 'procedural_fluency'],
    difficultyVector: enrich?.difficultyVector ?? {
      numberComplexity: 2,
      steps: 1,
      abstraction: 2,
      representation: 2,
      contextFamiliarity: 1,
      reasoningDemand: 2,
      languageLoad: 1,
      scaffolding: 2,
      transferDemand: 1,
    },
    guidedItems,
    independentItems,
    transferItem,
    retentionItem,
    authorId: 'demo_author_seed',
  };
});

const BASE_CURRICULUM_OBJECTIVES: LearningObjective[] = [
  ...LEGACY_MAPPED_OBJECTIVES,
  ...NEW_SYLLABUS_OBJECTIVES_2025,
  ...BATCH_P1_P2_LESSONS,
  ...BATCH_P3_LESSONS,
  ...BATCH_P4_LESSONS,
  ...BATCH_P5_STANDARD_LESSONS,
  ...BATCH_P5_FOUNDATION_LESSONS,
  ...BATCH_P6_LESSONS,
];

export const CURRICULUM_OBJECTIVES: LearningObjective[] = [
  ...BASE_CURRICULUM_OBJECTIVES,
  ...P6_STANDARD_GENERATED_OBJECTIVES,
];

export const LEVEL_OPTIONS: GradeLevel[] = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

export function pathwaysForLevel(level: GradeLevel): Pathway[] {
  if (level === 'P5' || level === 'P6') {
    return ['Standard', 'Foundation'];
  }
  return ['Core'];
}

export function getObjectivesForLearner(level: GradeLevel, pathway: Pathway): LearningObjective[] {
  return CURRICULUM_OBJECTIVES.filter((obj) => obj.level === level && obj.pathway === pathway);
}

export function getObjectiveById(id: string): LearningObjective | undefined {
  return CURRICULUM_OBJECTIVES.find((obj) => obj.id === id);
}
