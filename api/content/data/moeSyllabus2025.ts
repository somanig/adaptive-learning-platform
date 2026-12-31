import type {
  CohortCompletenessStats,
  CohortKey,
  ContentReviewRecord,
  GradeLevel,
  LearningObjective,
  MoeFrameworkMetadata,
  MoeLearningOutcome,
  MoeStrand,
  MoeSyllabusTopic,
  Pathway,
} from '../types/domain';

export const MOE_SYLLABUS_VERSION = 'Oct 2025 (2021 Cohort)';
export const MOE_SYLLABUS_SOURCE_ID = 'src_moe_math_2021_oct2025';
export const MOE_SYLLABUS_PDF_URL = '/assets/aistudio/Maths_e8f77fe1.pdf';

export interface MoeCohortMeta {
  key: CohortKey;
  label: string;
  shortLabel: string;
  level: GradeLevel;
  pathway: Pathway;
  pdfPages: string;
  notes: string;
}

export const MOE_COHORTS: MoeCohortMeta[] = [
  {
    key: 'P1',
    label: 'Primary 1 (Common)',
    shortLabel: 'P1',
    level: 'P1',
    pathway: 'Core',
    pdfPages: '31–32',
    notes: 'Common P1–P4 syllabus. Assumes no formal prior learning of mathematics.',
  },
  {
    key: 'P2',
    label: 'Primary 2 (Common)',
    shortLabel: 'P2',
    level: 'P2',
    pathway: 'Core',
    pdfPages: '33–34',
    notes: 'Common P1–P4 syllabus. Introduces Fractions, 3D Shapes, and scaled Picture Graphs.',
  },
  {
    key: 'P3',
    label: 'Primary 3 (Common)',
    shortLabel: 'P3',
    level: 'P3',
    pathway: 'Core',
    pdfPages: '35–36',
    notes: 'Common P1–P4 syllabus. Introduces Equivalent Fractions, Area & Perimeter, Angles, and Bar Graphs.',
  },
  {
    key: 'P4',
    label: 'Primary 4 (Common)',
    shortLabel: 'P4',
    level: 'P4',
    pathway: 'Core',
    pdfPages: '37–40',
    notes: 'Common P1–P4 syllabus. Introduces Factors & Multiples, Decimals, Line Symmetry, Nets, and Line Graphs / Pie Charts.',
  },
  {
    key: 'P5_Standard',
    label: 'Primary 5 Standard',
    shortLabel: 'P5 Std',
    level: 'P5',
    pathway: 'Standard',
    pdfPages: '41–42',
    notes: 'Continues P1–P4 syllabus. Ratio is NOT in P5 Standard (moved to P6 Standard in 2021 syllabus). Statistics strand has no P5 Standard topics.',
  },
  {
    key: 'P5_Foundation',
    label: 'Primary 5 Foundation',
    shortLabel: 'P5 Fdn',
    level: 'P5',
    pathway: 'Foundation',
    pdfPages: '45–48',
    notes: 'Revisits key P1–P4 concepts and introduces a subset of P5 Standard (e.g., Rate, Volume with unit cubes, straight-line/point/vertically opposite angles).',
  },
  {
    key: 'P6_Standard',
    label: 'Primary 6 Standard',
    shortLabel: 'P6 Std',
    level: 'P6',
    pathway: 'Standard',
    pdfPages: '43–44',
    notes: 'Applicable to P6 from 2026 onwards (p. 30 footnote 5). Includes Ratio, Algebra, Circles, Special Quadrilaterals, and Average.',
  },
  {
    key: 'P6_Foundation',
    label: 'Primary 6 Foundation',
    shortLabel: 'P6 Fdn',
    level: 'P6',
    pathway: 'Foundation',
    pdfPages: '49–50',
    notes: 'Applicable to P6 from 2026 onwards. Includes Fractions division, Decimals, Percentage, Area of Triangle, Volume, Pie Charts, and Average.',
  },
];

export const MOE_SYLLABUS_2025_FRAMEWORK: MoeFrameworkMetadata = {
  sourceId: MOE_SYLLABUS_SOURCE_ID,
  title: 'Mathematics Syllabus — Primary One to Six',
  editionLabel: 'Implementation starting with 2021 Primary One Cohort',
  updatedDate: 'Oct 2025',
  copyrightNotice:
    '© Copyright 2025 Curriculum Planning and Development Division, Ministry of Education Singapore (personal/non-commercial reference).',
  pdfPath: MOE_SYLLABUS_PDF_URL,
  totalPages: 50,
  cohortTransitionNote:
    'In 2025, the 2021 syllabus applies to P1–P5 (P6 used the 2013 syllabus). From 2026 onwards, the 2021 syllabus applies to P6 as well (pp. 30–31, footnotes 5–6).',
  pathwayStructureNote:
    'P1–P4 follow a common syllabus. P5–P6 Standard continues P1–P4. P5–P6 Foundation revisits key P1–P4 concepts and introduces a subset of Standard (p. 4).',
  keyFocusAreas: [
    'Continue to develop critical mathematical processes that support 21st century competencies',
    'Develop a greater awareness of the big ideas in mathematics to deepen understanding and appreciation',
    'Give greater emphasis to metacognition to promote self-directed learning and reflection',
  ],
  recurringThemes: [
    {
      name: 'Properties and Relationships',
      question: 'What are the properties of mathematical objects and how are they related?',
      page: 9,
    },
    {
      name: 'Operations and Algorithms',
      question: 'What meaningful actions can we perform on the mathematical objects and how do we carry them out?',
      page: 9,
    },
    {
      name: 'Representations and Communications',
      question: 'How can the mathematical objects and concepts be represented and communicated within and beyond the discipline?',
      page: 9,
    },
    {
      name: 'Abstractions and Applications',
      question: 'How can the mathematical objects be further abstracted and where can they be applied?',
      page: 10,
    },
  ],
  bigIdeas: [
    {
      name: 'Diagrams',
      mainThemes: 'Representations and Communications',
      summary: 'Succinct visual representations that communicate properties and facilitate problem solving.',
      page: 11,
    },
    {
      name: 'Equivalence',
      mainThemes: 'Properties and Relationships, Operations and Algorithms',
      summary: 'Equality of two mathematical objects represented in different forms.',
      page: 11,
    },
    {
      name: 'Invariance',
      mainThemes: 'Properties and Relationships, Operations and Algorithms',
      summary: 'A property of a mathematical object that remains unchanged under a transformation.',
      page: 11,
    },
    {
      name: 'Measures',
      mainThemes: 'Abstractions and Applications',
      summary: 'Numbers with units used to quantify, analyse, compare, and order real-world or mathematical properties.',
      page: 12,
    },
    {
      name: 'Notations',
      mainThemes: 'Representations and Communications',
      summary: 'Concise, universally understood symbolic writing systems for mathematical objects and operations.',
      page: 12,
    },
    {
      name: 'Proportionality',
      mainThemes: 'Properties and Relationships',
      summary: 'Multiplicative relationships underlying fractions, ratios, rates, and percentages.',
      page: 12,
    },
  ],
  pentagonComponents: [
    { name: 'Concepts', summary: 'Understanding properties, relationships, operations, and algorithms across strands.', page: 13 },
    { name: 'Skills', summary: 'Proficiency in operations, spatial visualisation, data handling, and mathematical tools.', page: 14 },
    { name: 'Processes', summary: 'Abstracting, reasoning, representing and communicating, applying and modelling.', page: 14 },
    { name: 'Metacognition', summary: 'Awareness, monitoring, and regulation of one’s own thinking and learning.', page: 14 },
    { name: 'Attitudes', summary: 'Belief, appreciation, confidence, motivation, interest, and perseverance.', page: 14 },
  ],
  skills: [
    'Numerical calculation',
    'Algebraic manipulation',
    'Spatial visualisation',
    'Data analysis',
    'Measurement',
    'Use of mathematical tools',
    'Estimation',
  ],
  processes: [
    'Abstracting',
    'Reasoning',
    'Representing and communicating',
    'Applying and modelling (formalised at secondary level; real-world formulation & reasonableness at primary)',
  ],
  competencies21cc: ['Critical Thinking', 'Adaptive Thinking', 'Inventive Thinking'],
  pedagogyPhases: [
    { phase: 'Readiness', approaches: ['Prior & prerequisite knowledge', 'Motivating contexts', 'Learning environment'], page: 19 },
    { phase: 'Engagement', approaches: ['Activity-based Learning', 'Inquiry-based Learning', 'Direct Instruction'], page: 19 },
    { phase: 'Mastery', approaches: ['Motivated Practice', 'Reflective Review', 'Extended Learning'], page: 20 },
  ],
  assessmentTypes: [
    { kind: 'Formative Assessment', methods: ['Diagnostic Assessment', 'Class Activities', 'Classroom Discourse', 'Individual or Group Tasks'], page: 25 },
    { kind: 'Summative Assessment', methods: ['Table of Specification (TOS)', 'Balanced difficulty across syllabus outcomes'], page: 28 },
  ],
  disclaimer:
    'MAKING WORKING APPS is an independent educational platform. It cites the MOE Primary Mathematics Syllabus (Oct 2025) strictly as a curriculum structure reference and is NOT MOE-approved, endorsed, or affiliated with MOE Singapore.',
};

// Compact factory helper to keep all 92 official topics exact and maintainable
function t(
  id: string,
  cohort: CohortKey,
  level: GradeLevel,
  pathway: Pathway,
  strand: MoeStrand,
  subStrand: string,
  topicNumber: number,
  topic: string,
  pdfPage: number,
  outcomes: MoeLearningOutcome[],
  opts: {
    prerequisites?: string[];
    relatedSkills?: string[];
    relatedProcesses?: string[];
    mappedObjectiveIds?: string[];
  } = {},
): MoeSyllabusTopic {
  const mappedObjectiveIds = opts.mappedObjectiveIds ?? [];
  return {
    id,
    cohort,
    level,
    pathway,
    strand,
    subStrand,
    topicNumber,
    topic,
    pdfPage,
    syllabusVersion: MOE_SYLLABUS_VERSION,
    outcomes,
    prerequisites: opts.prerequisites ?? [],
    relatedSkills: opts.relatedSkills ?? defaultSkillsForStrand(strand),
    relatedProcesses: opts.relatedProcesses ?? ['Reasoning', 'Representing and communicating'],
    mappedObjectiveIds,
    validationStatus: mappedObjectiveIds.length > 0 ? 'mapped_to_original_content' : 'extracted_from_official_pdf',
  };
}

function defaultSkillsForStrand(strand: MoeStrand): string[] {
  switch (strand) {
    case 'Number and Algebra':
      return ['Numerical calculation', 'Estimation'];
    case 'Measurement and Geometry':
      return ['Measurement', 'Spatial visualisation', 'Use of mathematical tools'];
    case 'Statistics':
      return ['Data analysis', 'Estimation'];
  }
}

const o = (ref: string, statement: string, subPoints?: string[], noCalculator?: boolean): MoeLearningOutcome => ({
  ref,
  statement,
  ...(subPoints ? { subPoints } : {}),
  ...(noCalculator ? { noCalculator: true } : {}),
});

/**
 * COMPLETE EXTRACTED TOPICS — MOE Primary Mathematics Syllabus (Oct 2025, pp. 31–50).
 * Counts: P1 (8), P2 (11), P3 (12), P4 (15), P5 Standard (12), P5 Foundation (17),
 *         P6 Standard (8), P6 Foundation (9)  =>  Total: 92 topics.
 */
export const MOE_SYLLABUS_TOPICS: MoeSyllabusTopic[] = [
  // ======================= PRIMARY 1 (pp. 31–32) — 8 topics =======================
  t('moe25_p1_wn_1', 'P1', 'P1', 'Core', 'Number and Algebra', 'Whole Numbers', 1, 'Numbers up to 100', 31, [
    o('1.1', 'counting to tell the number of objects in a given set'),
    o('1.2', 'number notation, representations and place values (tens, ones)'),
    o('1.3', 'reading and writing numbers in numerals and in words'),
    o('1.4', 'comparing the number of objects in two or more sets'),
    o('1.5', 'comparing and ordering numbers'),
    o('1.6', 'patterns in number sequences'),
    o('1.7', 'ordinal numbers (first, second, up to tenth) and symbols (1st, 2nd, 3rd, etc.)'),
  ]),
  t('moe25_p1_wn_2', 'P1', 'P1', 'Core', 'Number and Algebra', 'Whole Numbers', 2, 'Addition and Subtraction', 31, [
    o('2.1', 'concepts of addition and subtraction'),
    o('2.2', 'use of +, − and ='),
    o('2.3', 'relationship between addition and subtraction'),
    o('2.4', 'adding more than two 1-digit numbers'),
    o('2.5', 'adding and subtracting within 100'),
    o('2.6', 'adding and subtracting using algorithms'),
    o('2.7', 'mental calculation involving addition and subtraction', [
      'within 20',
      'of a 2-digit number and ones without renaming',
      'of a 2-digit number and tens',
    ]),
  ], {
    prerequisites: ['moe25_p1_wn_1'],
    mappedObjectiveIds: ['p1_number_bonds_10', 'p1_add_sub_20'],
  }),
  t('moe25_p1_wn_3', 'P1', 'P1', 'Core', 'Number and Algebra', 'Whole Numbers', 3, 'Multiplication and Division', 31, [
    o('3.1', 'concepts of multiplication and division'),
    o('3.2', 'use of ×'),
    o('3.3', 'multiplying within 40'),
    o('3.4', 'dividing within 20'),
  ], { prerequisites: ['moe25_p1_wn_2'] }),
  t('moe25_p1_money_1', 'P1', 'P1', 'Core', 'Number and Algebra', 'Money', 1, 'Money', 31, [
    o('1.1', 'counting amount of money', ['in cents up to $1', 'in dollars up to $100']),
  ], {
    prerequisites: ['moe25_p1_wn_1'],
    mappedObjectiveIds: ['p1_money_counting'],
  }),
  t('moe25_p1_meas_1', 'P1', 'P1', 'Core', 'Measurement and Geometry', 'Measurement', 1, 'Length', 32, [
    o('1.1', 'measuring length in centimetres'),
    o('1.2', 'use of abbreviation cm'),
    o('1.3', 'comparing and ordering lengths in cm'),
    o('1.4', 'measuring and drawing a line segment to the nearest cm'),
  ], { prerequisites: ['moe25_p1_wn_1'] }),
  t('moe25_p1_meas_2', 'P1', 'P1', 'Core', 'Measurement and Geometry', 'Measurement', 2, 'Time', 32, [
    o('2.1', 'telling time to 5 minutes'),
    o('2.2', "use of 'am' and 'pm'"),
    o('2.3', 'use of abbreviations h and min'),
    o('2.4', 'duration of one hour/half hour'),
  ], { prerequisites: ['moe25_p1_wn_1'] }),
  t('moe25_p1_geo_1', 'P1', 'P1', 'Core', 'Measurement and Geometry', 'Geometry', 1, '2D Shapes', 32, [
    o('1.1', 'identifying, naming, describing and classifying 2D shapes', [
      'rectangle',
      'square',
      'triangle',
      'circle',
      'half circle',
      'quarter circle',
    ]),
    o('1.2', 'forming different 2D figures with', [
      'rectangle',
      'square',
      'triangle',
      'circle',
      'half circle',
      'quarter circle',
    ]),
    o('1.3', 'identifying the 2D shapes that make up a given figure'),
    o('1.4', 'copying figures on dot grid or square grid'),
  ]),
  t('moe25_p1_stat_1', 'P1', 'P1', 'Core', 'Statistics', 'Data Representation and Interpretation', 1, 'Picture Graphs', 32, [
    o('1.1', 'reading and interpreting data from picture graphs'),
  ], { prerequisites: ['moe25_p1_wn_1'] }),

  // ======================= PRIMARY 2 (pp. 33–34) — 11 topics =======================
  t('moe25_p2_wn_1', 'P2', 'P2', 'Core', 'Number and Algebra', 'Whole Numbers', 1, 'Numbers up to 1000', 33, [
    o('1.1', 'counting in tens/hundreds'),
    o('1.2', 'number notation, representations and place values (hundreds, tens, ones)'),
    o('1.3', 'reading and writing numbers in numerals and in words'),
    o('1.4', 'comparing and ordering numbers'),
    o('1.5', 'patterns in number sequences'),
    o('1.6', 'odd and even numbers'),
  ], {
    prerequisites: ['moe25_p1_wn_1'],
    mappedObjectiveIds: ['p2_place_value_1000'],
  }),
  t('moe25_p2_wn_2', 'P2', 'P2', 'Core', 'Number and Algebra', 'Whole Numbers', 2, 'Addition and Subtraction', 33, [
    o('2.1', 'addition and subtraction algorithms (up to 3 digits)'),
    o('2.2', 'mental calculation involving addition and subtraction of a 3-digit number and ones/tens/hundreds'),
  ], { prerequisites: ['moe25_p1_wn_2', 'moe25_p2_wn_1'] }),
  t('moe25_p2_wn_3', 'P2', 'P2', 'Core', 'Number and Algebra', 'Whole Numbers', 3, 'Multiplication and Division', 33, [
    o('3.1', 'multiplication tables of 2, 3, 4, 5 and 10'),
    o('3.2', 'use of ÷'),
    o('3.3', 'relationship between multiplication and division'),
    o('3.4', 'multiplying and dividing within the multiplication tables'),
    o('3.5', 'mental calculation involving multiplication and division within multiplication tables of 2, 3, 4, 5 and 10'),
  ], { prerequisites: ['moe25_p1_wn_3'] }),
  t('moe25_p2_frac_1', 'P2', 'P2', 'Core', 'Number and Algebra', 'Fractions', 1, 'Fraction of a Whole', 33, [
    o('1.1', 'fraction as part of a whole'),
    o('1.2', 'notation and representations of fractions'),
    o('1.3', 'comparing and ordering fractions with denominators of given fractions not exceeding 12', [
      'unit fractions',
      'like fractions',
    ]),
  ], {
    prerequisites: ['moe25_p2_wn_1'],
    mappedObjectiveIds: ['p2_fraction_parts'],
  }),
  t('moe25_p2_frac_2', 'P2', 'P2', 'Core', 'Number and Algebra', 'Fractions', 2, 'Addition and Subtraction', 33, [
    o('2.1', 'adding and subtracting like fractions within one whole with denominators of given fractions not exceeding 12'),
  ], { prerequisites: ['moe25_p2_frac_1'] }),
  t('moe25_p2_money_1', 'P2', 'P2', 'Core', 'Number and Algebra', 'Money', 1, 'Money', 33, [
    o('1.1', 'counting amount of money in dollars and cents'),
    o('1.2', 'reading and writing money in decimal notation'),
    o('1.3', 'comparing two or three amounts of money'),
    o('1.4', 'converting an amount of money in decimal notation to cents only, and vice versa'),
  ], {
    prerequisites: ['moe25_p1_money_1', 'moe25_p2_wn_1'],
    mappedObjectiveIds: ['p2_money_decimals'],
  }),
  t('moe25_p2_meas_1', 'P2', 'P2', 'Core', 'Measurement and Geometry', 'Measurement', 1, 'Length, Mass and Volume', 34, [
    o('1.1', 'measuring', ['length in metres', 'mass in kilograms/grams', 'volume of liquid in litres']),
    o('1.2', 'using appropriate units of measurement and their abbreviations m, g, kg, ℓ'),
    o('1.3', 'comparing and ordering', ['lengths', 'masses', 'volumes']),
  ], { prerequisites: ['moe25_p1_meas_1'] }),
  t('moe25_p2_meas_2', 'P2', 'P2', 'Core', 'Measurement and Geometry', 'Measurement', 2, 'Time', 34, [
    o('2.1', 'telling time to the minute'),
    o('2.2', 'measuring time in hours and minutes'),
    o('2.3', 'converting time in hours and minutes to minutes only, and vice versa'),
  ], { prerequisites: ['moe25_p1_meas_2'] }),
  t('moe25_p2_geo_1', 'P2', 'P2', 'Core', 'Measurement and Geometry', 'Geometry', 1, '2D Shapes', 34, [
    o('1.1', 'making/completing patterns with 2D shapes according to one or two of the following attributes', [
      'size',
      'shape',
      'colour',
      'orientation',
    ]),
  ], { prerequisites: ['moe25_p1_geo_1'] }),
  t('moe25_p2_geo_2', 'P2', 'P2', 'Core', 'Measurement and Geometry', 'Geometry', 2, '3D Shapes', 34, [
    o('2.1', 'identifying, naming, describing and classifying 3D shapes', ['cube', 'cuboid', 'cone', 'cylinder', 'sphere']),
  ], { prerequisites: ['moe25_p1_geo_1'] }),
  t('moe25_p2_stat_1', 'P2', 'P2', 'Core', 'Statistics', 'Data Representation and Interpretation', 1, 'Picture Graphs with Scales', 34, [
    o('1.1', 'reading and interpreting data from picture graphs with scales'),
  ], { prerequisites: ['moe25_p1_stat_1', 'moe25_p2_wn_3'] }),

  // ======================= PRIMARY 3 (pp. 35–36) — 12 topics =======================
  t('moe25_p3_wn_1', 'P3', 'P3', 'Core', 'Number and Algebra', 'Whole Numbers', 1, 'Numbers up to 10 000', 35, [
    o('1.1', 'counting in hundreds/thousands'),
    o('1.2', 'number notation, representations and place values (thousands, hundreds, tens, ones)'),
    o('1.3', 'reading and writing numbers in numerals and in words'),
    o('1.4', 'comparing and ordering numbers'),
    o('1.5', 'patterns in number sequences'),
  ], { prerequisites: ['moe25_p2_wn_1'] }),
  t('moe25_p3_wn_2', 'P3', 'P3', 'Core', 'Number and Algebra', 'Whole Numbers', 2, 'Addition and Subtraction', 35, [
    o('2.1', 'addition and subtraction algorithms (up to 4 digits)'),
    o('2.2', 'mental calculation involving addition and subtraction of two 2-digit numbers'),
  ], { prerequisites: ['moe25_p2_wn_2', 'moe25_p3_wn_1'] }),
  t('moe25_p3_wn_3', 'P3', 'P3', 'Core', 'Number and Algebra', 'Whole Numbers', 3, 'Multiplication and Division', 35, [
    o('3.1', 'multiplication tables of 6, 7, 8 and 9'),
    o('3.2', 'multiplying and dividing within the multiplication tables'),
    o('3.3', 'division with remainder'),
    o('3.4', 'multiplication and division algorithms (up to 3 digits by 1 digit)'),
    o('3.5', 'mental calculation involving multiplication and division within multiplication tables'),
  ], { prerequisites: ['moe25_p2_wn_3'] }),
  t('moe25_p3_frac_1', 'P3', 'P3', 'Core', 'Number and Algebra', 'Fractions', 1, 'Equivalent fractions', 35, [
    o('1.1', 'equivalent fractions'),
    o('1.2', 'expressing a fraction in its simplest form'),
    o('1.3', 'comparing and ordering unlike fractions with denominators of given fractions not exceeding 12'),
    o('1.4', 'writing the equivalent fraction of a fraction given the denominator or the numerator'),
  ], {
    prerequisites: ['moe25_p2_frac_1'],
    mappedObjectiveIds: ['p3_equiv_fractions'],
  }),
  t('moe25_p3_frac_2', 'P3', 'P3', 'Core', 'Number and Algebra', 'Fractions', 2, 'Addition and Subtraction', 35, [
    o('2.1', 'adding and subtracting two related fractions within one whole with denominators of given fractions not exceeding 12'),
  ], { prerequisites: ['moe25_p2_frac_2', 'moe25_p3_frac_1'] }),
  t('moe25_p3_money_1', 'P3', 'P3', 'Core', 'Number and Algebra', 'Money', 1, 'Money', 35, [
    o('1.1', 'adding and subtracting money in decimal notation'),
  ], { prerequisites: ['moe25_p2_money_1', 'moe25_p2_wn_2'] }),
  t('moe25_p3_meas_1', 'P3', 'P3', 'Core', 'Measurement and Geometry', 'Measurement', 1, 'Length, Mass and Volume', 36, [
    o('1.1', 'measuring', ['length in kilometres (km)', 'volume of liquid in millilitres (ml)']),
    o('1.2', 'measuring length/mass/volume (of liquid) in compound units'),
    o('1.3', 'converting a measurement in compound units to the smaller unit, and vice versa', [
      'kilometres and metres',
      'metres and centimetres',
      'kilograms and grams',
      'litres and millilitres',
    ]),
  ], { prerequisites: ['moe25_p2_meas_1'] }),
  t('moe25_p3_meas_2', 'P3', 'P3', 'Core', 'Measurement and Geometry', 'Measurement', 2, 'Time', 36, [
    o('2.1', 'measuring time in seconds'),
    o('2.2', 'finding the starting time, finishing time or duration given the other two quantities'),
    o('2.3', '24-hour clock'),
  ], {
    prerequisites: ['moe25_p2_meas_2'],
    mappedObjectiveIds: ['p3_time_duration'],
  }),
  t('moe25_p3_av_1', 'P3', 'P3', 'Core', 'Measurement and Geometry', 'Area and Volume', 1, 'Area and Perimeter', 36, [
    o('1.1', 'concepts of area and perimeter of a plane figure'),
    o('1.2', 'measuring area in square units, cm² and m², excluding conversion between cm² and m²'),
    o('1.3', 'perimeter of', ['rectilinear figure', 'rectangle', 'square']),
    o('1.4', 'area of rectangle/square'),
  ], {
    prerequisites: ['moe25_p2_meas_1', 'moe25_p2_wn_3'],
    mappedObjectiveIds: ['p3_area_perimeter'],
  }),
  t('moe25_p3_geo_1', 'P3', 'P3', 'Core', 'Measurement and Geometry', 'Geometry', 1, 'Angles', 36, [
    o('1.1', 'concepts of angle'),
    o('1.2', 'right angles, angles greater than/smaller than a right angle'),
  ], { prerequisites: ['moe25_p1_geo_1'] }),
  t('moe25_p3_geo_2', 'P3', 'P3', 'Core', 'Measurement and Geometry', 'Geometry', 2, 'Perpendicular and Parallel Lines', 36, [
    o('2.1', 'perpendicular and parallel lines'),
    o('2.2', 'drawing perpendicular and parallel lines'),
  ], { prerequisites: ['moe25_p3_geo_1'] }),
  t('moe25_p3_stat_1', 'P3', 'P3', 'Core', 'Statistics', 'Data Representation and Interpretation', 1, 'Bar Graphs', 36, [
    o('1.1', 'reading and interpreting data from bar graphs'),
    o('1.2', 'using different scales on axis'),
  ], { prerequisites: ['moe25_p2_stat_1'] }),

  // ======================= PRIMARY 4 (pp. 37–40) — 15 topics =======================
  t('moe25_p4_wn_1', 'P4', 'P4', 'Core', 'Number and Algebra', 'Whole Numbers', 1, 'Numbers up to 100 000', 37, [
    o('1.1', 'number notation, representations and place values (ten thousands, thousands, hundreds, tens, ones)'),
    o('1.2', 'reading and writing numbers in numerals and in words'),
    o('1.3', 'comparing and ordering numbers'),
    o('1.4', 'patterns in number sequences'),
    o('1.5', 'rounding numbers to the nearest 10, 100 or 1000'),
    o('1.6', 'use of ≈'),
  ], { prerequisites: ['moe25_p3_wn_1'] }),
  t('moe25_p4_wn_2', 'P4', 'P4', 'Core', 'Number and Algebra', 'Whole Numbers', 2, 'Factors and Multiples', 37, [
    o('2.1', 'factors, multiples and their relationship'),
    o('2.2', 'determining if a 1-digit number is a factor of a given number within 100'),
    o('2.3', 'finding the common factors of two given numbers'),
    o('2.4', 'determining if a number is a multiple of a given 1-digit number'),
    o('2.5', 'finding the common multiples of two given 1-digit numbers'),
  ], {
    prerequisites: ['moe25_p3_wn_3'],
    mappedObjectiveIds: ['p4_factors_multiples'],
  }),
  t('moe25_p4_wn_3', 'P4', 'P4', 'Core', 'Number and Algebra', 'Whole Numbers', 3, 'Four Operations', 37, [
    o('3.1', 'multiplication algorithm', ['up to 4 digits by 1 digit', 'up to 3 digits by 2 digits']),
    o('3.2', 'division algorithm (up to 4 digits by 1 digit)'),
  ], { prerequisites: ['moe25_p3_wn_3'] }),
  t('moe25_p4_frac_1', 'P4', 'P4', 'Core', 'Number and Algebra', 'Fractions', 1, 'Mixed Numbers and Improper Fractions', 37, [
    o('1.1', 'mixed numbers, improper fractions and their relationship'),
  ], { prerequisites: ['moe25_p3_frac_1'] }),
  t('moe25_p4_frac_2', 'P4', 'P4', 'Core', 'Number and Algebra', 'Fractions', 2, 'Fraction of a Set', 37, [
    o('2.1', 'fraction as part of a set'),
  ], { prerequisites: ['moe25_p3_frac_1'] }),
  t('moe25_p4_frac_3', 'P4', 'P4', 'Core', 'Number and Algebra', 'Fractions', 3, 'Addition and Subtraction', 37, [
    o('3.1', 'adding and subtracting fractions with denominators of given fractions not exceeding 12 and not more than two different denominators'),
  ], {
    prerequisites: ['moe25_p3_frac_2'],
    mappedObjectiveIds: ['p4_unlike_fractions'],
  }),
  t('moe25_p4_dec_1', 'P4', 'P4', 'Core', 'Number and Algebra', 'Decimals', 1, 'Decimals up to 3 decimal places', 38, [
    o('1.1', 'notation, representations and place values (tenths, hundredths, thousandths)'),
    o('1.2', 'comparing and ordering decimals'),
    o('1.3', 'expressing decimals as fractions'),
    o('1.4', 'expressing fractions as decimals when the denominator is a factor of 10 or 100'),
    o('1.5', 'rounding decimals to', ['the nearest whole number', '1 decimal place', '2 decimal places']),
  ], { prerequisites: ['moe25_p3_frac_1', 'moe25_p3_money_1'] }),
  t('moe25_p4_dec_2', 'P4', 'P4', 'Core', 'Number and Algebra', 'Decimals', 2, 'Addition and Subtraction', 38, [
    o('2.1', 'adding and subtracting decimals (up to 2 decimal places)'),
  ], { prerequisites: ['moe25_p4_dec_1'] }),
  t('moe25_p4_dec_3', 'P4', 'P4', 'Core', 'Number and Algebra', 'Decimals', 3, 'Multiplication and Division', 38, [
    o('3.1', 'multiplying and dividing decimals (up to 2 decimal places) by a 1-digit whole number'),
    o('3.2', 'dividing a whole number by a whole number with quotient as a decimal'),
    o('3.3', 'rounding answers to a specified degree of accuracy'),
  ], { prerequisites: ['moe25_p4_dec_1', 'moe25_p4_wn_3'] }),
  t('moe25_p4_av_1', 'P4', 'P4', 'Core', 'Measurement and Geometry', 'Area and Volume', 1, 'Area and Perimeter', 39, [
    o('1.1', 'finding one dimension of a rectangle given the other dimension and its area/perimeter'),
    o('1.2', 'finding the length of one side of a square given its area/perimeter'),
    o('1.3', 'finding the area and perimeter of composite figures made up of rectangles and squares'),
  ], { prerequisites: ['moe25_p3_av_1'] }),
  t('moe25_p4_geo_1', 'P4', 'P4', 'Core', 'Measurement and Geometry', 'Geometry', 1, 'Angles', 39, [
    o('1.1', 'using notation such as ∠ABC and ∠a to name angles'),
    o('1.2', 'measuring angles in degrees'),
    o('1.3', 'drawing an angle of given size'),
  ], {
    prerequisites: ['moe25_p3_geo_1'],
    mappedObjectiveIds: ['p4_angles_turns'],
  }),
  t('moe25_p4_geo_2', 'P4', 'P4', 'Core', 'Measurement and Geometry', 'Geometry', 2, 'Rectangle and Square', 39, [
    o('2.1', 'properties of rectangle and square, excluding diagonal properties'),
    o('2.2', 'drawing rectangles and squares'),
  ], { prerequisites: ['moe25_p3_geo_2'] }),
  t('moe25_p4_geo_3', 'P4', 'P4', 'Core', 'Measurement and Geometry', 'Geometry', 3, 'Line Symmetry', 39, [
    o('3.1', 'identifying symmetric figures'),
    o('3.2', 'determining whether a straight line is a line of symmetry of a symmetric figure'),
    o('3.3', 'completing a symmetric figure with respect to a given line of symmetry on square grid'),
  ], { prerequisites: ['moe25_p2_geo_1'] }),
  t('moe25_p4_geo_4', 'P4', 'P4', 'Core', 'Measurement and Geometry', 'Geometry', 4, 'Nets', 39, [
    o('4.1', 'identifying 2D representations of', ['cube', 'cuboid', 'cone', 'cylinder', 'prism', 'pyramid']),
    o('4.2', 'drawing 2D representations of', ['cube', 'cuboid', 'prism', 'pyramid']),
    o('4.3', 'identifying the nets of 3D solids', ['cube', 'cuboid', 'prism', 'pyramid']),
    o('4.4', 'identifying the solid which can be formed by a given net'),
  ], { prerequisites: ['moe25_p2_geo_2'] }),
  t('moe25_p4_stat_1', 'P4', 'P4', 'Core', 'Statistics', 'Data Representation and Interpretation', 1, 'Tables, Line Graphs and Pie Charts', 40, [
    o('1.1', 'completing a table from given data'),
    o('1.2', 'reading and interpreting data from tables/line graphs/pie charts'),
  ], { prerequisites: ['moe25_p3_stat_1'] }),

  // ======================= PRIMARY 5 STANDARD (pp. 41–42) — 12 topics =======================
  // NOTE: Statistics strand is intentionally absent in P5 Standard. Ratio is in P6 Standard (p. 43).
  t('moe25_p5s_wn_1', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Whole Numbers', 1, 'Numbers up to 10 million', 41, [
    o('1.1', 'reading and writing numbers in numerals and in words'),
  ], { prerequisites: ['moe25_p4_wn_1'] }),
  t('moe25_p5s_wn_2', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Whole Numbers', 2, 'Four Operations', 41, [
    o('2.1', 'multiplying and dividing by 10, 100, 1000 and their multiples without calculator', undefined, true),
    o('2.2', 'order of operations without calculator', undefined, true),
    o('2.3', 'use of brackets without calculator', undefined, true),
  ], { prerequisites: ['moe25_p4_wn_3'] }),
  t('moe25_p5s_frac_1', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Fractions', 1, 'Fraction and Division', 41, [
    o('1.1', 'dividing a whole number by a whole number with quotient as a fraction'),
    o('1.2', 'expressing fractions as decimals'),
  ], { prerequisites: ['moe25_p4_frac_1', 'moe25_p4_dec_1'] }),
  t('moe25_p5s_frac_2', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Fractions', 2, 'Four Operations', 41, [
    o('2.1', 'adding and subtracting mixed numbers'),
    o('2.2', 'multiplying a proper/improper fraction and a whole number without calculator', undefined, true),
    o('2.3', 'multiplying a proper fraction and a proper/improper fractions without calculator', undefined, true),
    o('2.4', 'multiplying two improper fractions'),
    o('2.5', 'multiplying a mixed number and a whole number'),
  ], {
    prerequisites: ['moe25_p4_frac_3'],
    mappedObjectiveIds: ['p5s_bar_model_fractions'],
  }),
  t('moe25_p5s_dec_1', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Decimals', 1, 'Four Operations', 41, [
    o('1.1', 'multiplying and dividing decimals (up to 3 decimal places) by 10, 100, 1000 and their multiples without calculator', undefined, true),
    o('1.2', 'converting a measurement from a smaller unit to a larger unit in decimal form, and vice versa', [
      'kilometres and metres',
      'metres and centimetres',
      'kilograms and grams',
      'litres and millilitres',
    ]),
  ], { prerequisites: ['moe25_p4_dec_3', 'moe25_p3_meas_1'] }),
  t('moe25_p5s_pct_1', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Percentage', 1, 'Percentage', 41, [
    o('1.1', 'expressing a part of a whole as a percentage'),
    o('1.2', 'use of %'),
    o('1.3', 'finding a percentage part of a whole'),
    o('1.4', 'finding discount, GST and annual interest'),
  ], {
    prerequisites: ['moe25_p5s_frac_1', 'moe25_p4_dec_1'],
    mappedObjectiveIds: ['p5s_percentage_qty'],
  }),
  t('moe25_p5s_rate_1', 'P5_Standard', 'P5', 'Standard', 'Number and Algebra', 'Rate', 1, 'Rate', 41, [
    o('1.1', 'rate as the amount of a quantity per unit of another quantity'),
    o('1.2', 'finding rate, total amount or number of units given the other two quantities'),
  ], {
    prerequisites: ['moe25_p4_wn_3'],
    mappedObjectiveIds: ['p5s_rate_unit'],
  }),
  t('moe25_p5s_av_1', 'P5_Standard', 'P5', 'Standard', 'Measurement and Geometry', 'Area and Volume', 1, 'Area of Triangle', 42, [
    o('1.1', 'concepts of base and height of a triangle'),
    o('1.2', 'area of triangle'),
    o('1.3', 'finding the area of composite figures made up of rectangles, squares and triangles'),
  ], {
    prerequisites: ['moe25_p4_av_1'],
    mappedObjectiveIds: ['p5s_area_triangle'],
  }),
  t('moe25_p5s_av_2', 'P5_Standard', 'P5', 'Standard', 'Measurement and Geometry', 'Area and Volume', 2, 'Volume of Cube and Cuboid', 42, [
    o('2.1', 'building solids with unit cubes'),
    o('2.2', 'measuring volume in cubic units, cm³/m³, excluding conversion between cm³ and m³'),
    o('2.3', 'drawing cubes and cuboids on isometric grid'),
    o('2.4', 'volume of a cube/cuboid'),
    o('2.5', 'finding the volume of liquid in a rectangular tank'),
    o('2.6', 'relationship between ℓ (or ml) with cm³'),
  ], { prerequisites: ['moe25_p4_av_1', 'moe25_p3_meas_1'] }),
  t('moe25_p5s_geo_1', 'P5_Standard', 'P5', 'Standard', 'Measurement and Geometry', 'Geometry', 1, 'Angles', 42, [
    o('1.1', 'angles on a straight line'),
    o('1.2', 'angles at a point'),
    o('1.3', 'vertically opposite angles'),
    o('1.4', 'finding unknown angles'),
  ], { prerequisites: ['moe25_p4_geo_1'] }),
  t('moe25_p5s_geo_2', 'P5_Standard', 'P5', 'Standard', 'Measurement and Geometry', 'Geometry', 2, 'Triangle', 42, [
    o('2.1', 'properties of', ['isosceles triangle', 'equilateral triangle', 'right-angled triangle']),
    o('2.2', 'angle sum of a triangle'),
    o('2.3', 'finding unknown angles without additional construction of lines'),
  ], { prerequisites: ['moe25_p5s_geo_1'] }),
  t('moe25_p5s_geo_3', 'P5_Standard', 'P5', 'Standard', 'Measurement and Geometry', 'Geometry', 3, 'Parallelogram, Rhombus and Trapezium', 42, [
    o('3.1', 'properties of', ['parallelogram', 'rhombus', 'trapezium']),
    o('3.2', 'finding unknown angles without additional construction of lines'),
  ], { prerequisites: ['moe25_p4_geo_2', 'moe25_p5s_geo_2'] }),

  // ======================= PRIMARY 5 FOUNDATION (pp. 45–48) — 17 topics =======================
  t('moe25_p5f_wn_1', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Whole Numbers', 1, 'Numbers up to 10 million', 45, [
    o('1.1', 'reading and writing numbers in numerals and in words'),
    o('1.2', 'comparing and ordering numbers up to 100 000'),
    o('1.3', 'rounding numbers to the nearest 10, 100 or 1000'),
    o('1.4', 'patterns in number sequences'),
    o('1.5', 'use of ≈'),
  ], { prerequisites: ['moe25_p4_wn_1'] }),
  t('moe25_p5f_wn_2', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Whole Numbers', 2, 'Four Operations', 45, [
    o('2.1', 'addition and subtraction algorithms (up to 3 digits) without calculator', undefined, true),
    o('2.2', 'multiplication and division algorithms (up to 2 digits by 1 digit) without calculator', undefined, true),
    o('2.3', 'multiplying and dividing by 10, 100, 1000 and their multiples without calculator', undefined, true),
    o('2.4', 'order of operations'),
    o('2.5', 'use of brackets'),
    o('2.6', 'mental calculation involving', [
      'addition and subtraction of a 3-digit number and ones/tens/hundreds',
      'multiplication and division within the multiplication tables',
    ]),
  ], { prerequisites: ['moe25_p4_wn_3'] }),
  t('moe25_p5f_wn_3', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Whole Numbers', 3, 'Factors and Multiples', 45, [
    o('3.1', 'factors, multiples and their relationship'),
    o('3.2', 'determining if a 1-digit number is a factor of a given number within 100'),
    o('3.3', 'finding the common factors of two given numbers'),
    o('3.4', 'determining if a number is a multiple of a given 1-digit number'),
    o('3.5', 'finding the common multiples of two given 1-digit numbers'),
  ], {
    prerequisites: ['moe25_p3_wn_3'],
    mappedObjectiveIds: ['p5f_factors_multiples'],
  }),
  t('moe25_p5f_frac_1', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Fractions', 1, 'Concepts of Fractions', 45, [
    o('1.1', 'fraction as part of a whole'),
    o('1.2', 'fraction as part of a set'),
  ], { prerequisites: ['moe25_p2_frac_1'] }),
  t('moe25_p5f_frac_2', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Fractions', 2, 'Equivalent Fractions', 45, [
    o('2.1', 'equivalent fractions'),
    o('2.2', 'expressing a fraction in its simplest form'),
    o('2.3', 'comparing and ordering unlike fractions, with denominators of given fractions not exceeding 12'),
    o('2.4', 'writing the equivalent fraction of a fraction given the denominator or the numerator'),
  ], { prerequisites: ['moe25_p5f_frac_1'] }),
  t('moe25_p5f_frac_3', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Fractions', 3, 'Mixed Numbers and Improper Fractions', 45, [
    o('3.1', 'mixed numbers and improper fractions and their relationships'),
  ], { prerequisites: ['moe25_p5f_frac_2'] }),
  t('moe25_p5f_frac_4', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Fractions', 4, 'Four Operations', 45, [
    o('4.1', 'adding and subtracting fractions with denominators of given fractions not exceeding 12 and not more than two different denominators without calculator', undefined, true),
    o('4.2', 'adding and subtracting mixed numbers'),
    o('4.3', 'multiplying a proper/improper fraction and a whole number without calculator', undefined, true),
    o('4.4', 'multiplying a proper fraction and a proper/improper fraction without calculator', undefined, true),
  ], {
    prerequisites: ['moe25_p5f_frac_2'],
    mappedObjectiveIds: ['p5f_equiv_frac_ops'],
  }),
  t('moe25_p5f_dec_1', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Decimals', 1, 'Decimals up to 3 decimal places', 46, [
    o('1.1', 'notation, representations and place values (tenths, hundredths, thousandths)'),
    o('1.2', 'comparing and ordering decimals'),
    o('1.3', 'expressing decimals as fractions'),
    o('1.4', 'expressing fractions as decimals when the denominator is a factor of 10 or 100'),
    o('1.5', 'rounding decimals to', ['the nearest whole number', '1 decimal place', '2 decimal places']),
  ], { prerequisites: ['moe25_p5f_frac_1'] }),
  t('moe25_p5f_dec_2', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Decimals', 2, 'Four operations', 46, [
    o('2.1', 'adding and subtracting decimals (up to 2 decimal places) without calculator', undefined, true),
    o('2.2', 'multiplying and dividing decimals (up to 3 decimal places) by 10, 100, 1000 without calculator', undefined, true),
    o('2.3', 'converting a measurement from a smaller unit to a larger unit in decimal form, and vice versa', [
      'kilometres and metres',
      'metres and centimetres',
      'kilograms and grams',
      'litres and millilitres',
    ]),
  ], { prerequisites: ['moe25_p5f_dec_1'] }),
  t('moe25_p5f_rate_1', 'P5_Foundation', 'P5', 'Foundation', 'Number and Algebra', 'Rate', 1, 'Rate', 46, [
    o('1.1', 'rate as the amount of a quantity per unit of another quantity'),
    o('1.2', 'finding rate, total amount or number of units given the other two quantities'),
  ], { prerequisites: ['moe25_p5f_wn_2'] }),
  t('moe25_p5f_meas_1', 'P5_Foundation', 'P5', 'Foundation', 'Measurement and Geometry', 'Measurement', 1, 'Time', 47, [
    o('1.1', 'measuring time in hours and minutes'),
    o('1.2', 'converting time in hours and minutes to minutes only, and vice versa'),
    o('1.3', 'finding the starting time, finishing time or duration given the other two quantities'),
    o('1.4', '24-hour clock'),
  ], { prerequisites: ['moe25_p3_meas_2'] }),
  t('moe25_p5f_av_1', 'P5_Foundation', 'P5', 'Foundation', 'Measurement and Geometry', 'Area and Volume', 1, 'Area and Perimeter', 47, [
    o('1.1', 'concept of area and perimeter of a plane figure'),
    o('1.2', 'measuring area in square units, cm² and m², excluding conversion between cm² and m²'),
    o('1.3', 'area and perimeter of rectangle/square'),
    o('1.4', 'finding one dimension of a rectangle given the other dimension and its area/perimeter'),
    o('1.5', 'finding the length of one side of a square given its area/perimeter'),
    o('1.6', 'finding the area and perimeter of composite figures made up of rectangles and squares'),
  ], {
    prerequisites: ['moe25_p3_av_1'],
    mappedObjectiveIds: ['p5f_perimeter_area_simple'],
  }),
  t('moe25_p5f_av_2', 'P5_Foundation', 'P5', 'Foundation', 'Measurement and Geometry', 'Area and Volume', 2, 'Volume of Cube and Cuboid', 47, [
    o('2.1', 'building solids with unit cubes'),
    o('2.2', 'measuring volume in cubic units, cm³ and m³ excluding conversion between cm³ and m³'),
    o('2.3', 'drawing cubes and cuboids on isometric grid'),
  ], { prerequisites: ['moe25_p5f_av_1'] }),
  t('moe25_p5f_geo_1', 'P5_Foundation', 'P5', 'Foundation', 'Measurement and Geometry', 'Geometry', 1, 'Perpendicular and Parallel Lines', 47, [
    o('1.1', 'perpendicular and parallel lines'),
    o('1.2', 'drawing perpendicular and parallel lines'),
  ], { prerequisites: ['moe25_p3_geo_2'] }),
  t('moe25_p5f_geo_2', 'P5_Foundation', 'P5', 'Foundation', 'Measurement and Geometry', 'Geometry', 2, 'Angles', 47, [
    o('2.1', 'using notation such as ∠ABC and ∠a to name angles'),
    o('2.2', 'measuring angles in degrees'),
    o('2.3', 'drawing an angle of a given size'),
    o('2.4', 'angles on a straight line'),
    o('2.5', 'angles at a point'),
    o('2.6', 'vertically opposite angles'),
    o('2.7', 'finding unknown angles'),
  ], { prerequisites: ['moe25_p4_geo_1'] }),
  t('moe25_p5f_geo_3', 'P5_Foundation', 'P5', 'Foundation', 'Measurement and Geometry', 'Geometry', 3, 'Rectangle and Square', 47, [
    o('3.1', 'properties of rectangle and square, excluding diagonal properties'),
    o('3.2', 'drawing rectangle and square'),
  ], { prerequisites: ['moe25_p5f_geo_1'] }),
  t('moe25_p5f_stat_1', 'P5_Foundation', 'P5', 'Foundation', 'Statistics', 'Data Representation and Interpretation', 1, 'Tables, Bar Graphs and Line Graphs', 48, [
    o('1.1', 'reading and interpreting data from tables/graphs'),
    o('1.2', 'completing a table from given data'),
  ], { prerequisites: ['moe25_p4_stat_1'] }),

  // ======================= PRIMARY 6 STANDARD (pp. 43–44) — 8 topics =======================
  t('moe25_p6s_frac_1', 'P6_Standard', 'P6', 'Standard', 'Number and Algebra', 'Fractions', 1, 'Four Operations', 43, [
    o('1.1', 'dividing a proper fraction by a whole number without calculator', undefined, true),
    o('1.2', 'dividing a whole number/proper fraction by a proper fraction without calculator', undefined, true),
  ], { prerequisites: ['moe25_p5s_frac_2'] }),
  t('moe25_p6s_pct_1', 'P6_Standard', 'P6', 'Standard', 'Number and Algebra', 'Percentage', 1, 'Percentage', 43, [
    o('1.1', 'finding the whole given a part and the percentage'),
    o('1.2', 'finding percentage increase/decrease'),
  ], {
    prerequisites: ['moe25_p5s_pct_1'],
    mappedObjectiveIds: ['p6s_frp_connect'],
  }),
  t('moe25_p6s_ratio_1', 'P6_Standard', 'P6', 'Standard', 'Number and Algebra', 'Ratio', 1, 'Ratio', 43, [
    o('1.1', 'notation, representations and interpretation of a:b and a:b:c, where a, b and c are whole numbers, excluding ratios involving fractions and decimals'),
    o('1.2', 'equivalent ratios'),
    o('1.3', 'dividing a quantity in a given ratio'),
    o('1.4', 'expressing a ratio in its simplest form'),
    o('1.5', 'finding the ratio of two or three given quantities'),
    o('1.6', 'finding the missing term in a pair of equivalent ratios'),
    o('1.7', 'relationship between fraction and ratio'),
  ], {
    prerequisites: ['moe25_p5s_frac_1', 'moe25_p4_wn_2'],
    mappedObjectiveIds: ['p6s_ratio_official'],
  }),
  t('moe25_p6s_alg_1', 'P6_Standard', 'P6', 'Standard', 'Number and Algebra', 'Algebra', 1, 'Algebra', 43, [
    o('1.1', 'using a letter to represent an unknown number'),
    o('1.2', 'notation, representations and interpretation of simple algebraic expressions', ['a ± 3', 'a × 3 or 3a', 'a ÷ 3 or a/3']),
    o('1.3', 'simplifying simple linear expressions excluding brackets'),
    o('1.4', 'evaluating simple linear expressions by substitution'),
    o('1.5', 'simple linear equations involving whole number coefficient only'),
  ], {
    prerequisites: ['moe25_p5s_wn_2'],
    relatedSkills: ['Algebraic manipulation', 'Numerical calculation'],
    mappedObjectiveIds: ['p6s_algebra_intro'],
  }),
  t('moe25_p6s_av_1', 'P6_Standard', 'P6', 'Standard', 'Measurement and Geometry', 'Area and Volume', 1, 'Area and Circumference of Circle', 44, [
    o('1.1', 'area and circumference of circle'),
    o('1.2', 'finding the area and perimeter of', ['semicircle', 'quarter circle']),
    o('1.3', 'finding the area and perimeter of composite figures made up of square, rectangle, triangle, semicircle and quarter circle'),
  ], { prerequisites: ['moe25_p5s_av_1'] }),
  t('moe25_p6s_av_2', 'P6_Standard', 'P6', 'Standard', 'Measurement and Geometry', 'Area and Volume', 2, 'Volume of Cube and Cuboid', 44, [
    o('2.1', 'finding one dimension of a cuboid given its volume and the other dimensions'),
    o('2.2', 'finding the length of one edge of a cube given its volume'),
    o('2.3', 'finding the height of a cuboid given its volume and base area'),
    o('2.4', 'finding the area of a face of a cuboid given its volume and one dimension'),
    o('2.5', 'use of √, ³√'),
  ], { prerequisites: ['moe25_p5s_av_2'] }),
  t('moe25_p6s_geo_1', 'P6_Standard', 'P6', 'Standard', 'Measurement and Geometry', 'Geometry', 1, 'Special Quadrilaterals', 44, [
    o('1.1', 'finding unknown angles, without additional construction of lines, in composite geometric figures involving', [
      'square',
      'rectangle',
      'triangle',
      'parallelogram',
      'rhombus',
      'trapezium',
    ]),
  ], { prerequisites: ['moe25_p5s_geo_3'] }),
  t('moe25_p6s_stat_1', 'P6_Standard', 'P6', 'Standard', 'Statistics', 'Data Analysis', 1, 'Average of a Set of Data', 44, [
    o('1.1', "average as 'total value ÷ number of data'"),
    o('1.2', 'relationship between average, total value and number of data'),
  ], {
    prerequisites: ['moe25_p5s_wn_2'],
    mappedObjectiveIds: ['p6s_average_data'],
  }),

  // ======================= PRIMARY 6 FOUNDATION (pp. 49–50) — 9 topics =======================
  t('moe25_p6f_frac_1', 'P6_Foundation', 'P6', 'Foundation', 'Number and Algebra', 'Fractions', 1, 'Fraction and Division', 49, [
    o('1.1', 'dividing a whole number by a whole number with quotient as a fraction'),
    o('1.2', 'expressing fractions as decimals'),
  ], { prerequisites: ['moe25_p5f_frac_3', 'moe25_p5f_dec_1'] }),
  t('moe25_p6f_frac_2', 'P6_Foundation', 'P6', 'Foundation', 'Number and Algebra', 'Fractions', 2, 'Four Operations', 49, [
    o('2.1', 'dividing a proper fraction by a whole number'),
    o('2.2', 'dividing a whole number/proper fraction by a proper fraction'),
  ], { prerequisites: ['moe25_p5f_frac_4'] }),
  t('moe25_p6f_dec_1', 'P6_Foundation', 'P6', 'Foundation', 'Number and Algebra', 'Decimals', 1, 'Multiplication and Division', 49, [
    o('1.1', 'multiplying and dividing decimals'),
    o('1.2', 'dividing a whole number by a whole number with quotient as a decimal without calculator', undefined, true),
    o('1.3', 'rounding answers to a specified degree of accuracy'),
  ], { prerequisites: ['moe25_p5f_dec_2'] }),
  t('moe25_p6f_pct_1', 'P6_Foundation', 'P6', 'Foundation', 'Number and Algebra', 'Percentage', 1, 'Percentage', 49, [
    o('1.1', 'expressing a part of a whole as a percentage'),
    o('1.2', 'use of %'),
    o('1.3', 'finding a percentage part of a whole'),
    o('1.4', 'finding discount, GST and annual interest'),
  ], {
    prerequisites: ['moe25_p6f_frac_1'],
    mappedObjectiveIds: ['p6f_percent_discount'],
  }),
  t('moe25_p6f_av_1', 'P6_Foundation', 'P6', 'Foundation', 'Measurement and Geometry', 'Area and Volume', 1, 'Area of Triangle', 49, [
    o('1.1', 'concepts of base and height of a triangle'),
    o('1.2', 'area of triangle'),
    o('1.3', 'finding the area and perimeter of composite figures made up of squares, rectangles and triangles'),
  ], { prerequisites: ['moe25_p5f_av_1'] }),
  t('moe25_p6f_av_2', 'P6_Foundation', 'P6', 'Foundation', 'Measurement and Geometry', 'Area and Volume', 2, 'Volume of cube and cuboid', 49, [
    o('2.1', 'volume of a cube/cuboid'),
    o('2.2', 'finding the volume of liquid in a rectangular tank excluding conversion between cm³ and m³'),
    o('2.3', 'relationship between ℓ (or ml) with cm³'),
  ], { prerequisites: ['moe25_p5f_av_2'] }),
  t('moe25_p6f_geo_1', 'P6_Foundation', 'P6', 'Foundation', 'Measurement and Geometry', 'Geometry', 1, 'Rectangle, square and triangle', 49, [
    o('1.1', 'properties of', ['isosceles triangle', 'equilateral triangle', 'right-angled triangle']),
    o('1.2', 'angle sum of a triangle'),
    o('1.3', 'finding unknown angles, without additional construction of lines, in composite geometric figures involving', [
      'square',
      'rectangle',
      'triangle',
    ]),
  ], { prerequisites: ['moe25_p5f_geo_2', 'moe25_p5f_geo_3'] }),
  t('moe25_p6f_stat_1', 'P6_Foundation', 'P6', 'Foundation', 'Statistics', 'Data Representation and Interpretation', 1, 'Pie Charts', 50, [
    o('1.1', 'reading and interpreting data from pie charts'),
  ], { prerequisites: ['moe25_p5f_stat_1'] }),
  t('moe25_p6f_stat_2', 'P6_Foundation', 'P6', 'Foundation', 'Statistics', 'Data Analysis', 1, 'Average of a set of data', 50, [
    o('1.1', "average as 'total value ÷ number of data'"),
    o('1.2', 'relationship between average, total value and number of data'),
  ], {
    prerequisites: ['moe25_p5f_wn_2'],
    mappedObjectiveIds: ['p6f_average_data'],
  }),
];

export function getSyllabusTopicsForCohort(cohort: CohortKey): MoeSyllabusTopic[] {
  return MOE_SYLLABUS_TOPICS.filter((topic) => topic.cohort === cohort);
}

export function getSyllabusTopicById(id: string): MoeSyllabusTopic | undefined {
  return MOE_SYLLABUS_TOPICS.find((topic) => topic.id === id);
}

/**
 * Returns every objective mapped to an official syllabus topic, combining static
 * mappedObjectiveIds with dynamic officialTopicId links (excluding legacy
 * misplacement alerts so P5S Ratio never pollutes P6S Ratio).
 */
export function getObjectivesForSyllabusTopic(
  topic: MoeSyllabusTopic,
  objectives: LearningObjective[],
): LearningObjective[] {
  const seen = new Set<string>();
  const matched: LearningObjective[] = [];
  const objById = new Map<string, LearningObjective>();
  for (const obj of objectives) objById.set(obj.id, obj);

  for (const id of topic.mappedObjectiveIds) {
    const obj = objById.get(id);
    if (obj && !seen.has(obj.id)) {
      seen.add(obj.id);
      matched.push(obj);
    }
  }

  for (const obj of objectives) {
    if (
      obj.officialTopicId === topic.id &&
      obj.contentOrigin !== 'legacy_demo_needs_remapping' &&
      !seen.has(obj.id)
    ) {
      seen.add(obj.id);
      matched.push(obj);
    }
  }

  return matched;
}

/**
 * Computes real-time curriculum completeness separately across all 8 cohorts
 * (P1, P2, P3, P4, P5 Standard, P5 Foundation, P6 Standard, P6 Foundation)
 * with 7 distinct indicators kept separate from educator approval.
 */
export function computeCurriculumCompleteness(
  objectives: LearningObjective[],
  reviews: ContentReviewRecord[],
): CohortCompletenessStats[] {
  const reviewByObj = new Map<string, ContentReviewRecord>();
  for (const r of reviews) reviewByObj.set(r.objectiveId, r);

  return MOE_COHORTS.map((meta) => {
    const cohortTopics = MOE_SYLLABUS_TOPICS.filter((topic) => topic.cohort === meta.key);
    const cohortObjectives = objectives.filter(
      (obj) => obj.level === meta.level && obj.pathway === meta.pathway,
    );

    const topicsWithContent = cohortTopics.filter(
      (topic) => getObjectivesForSyllabusTopic(topic, objectives).length > 0,
    );

    const mappedUniqueIds = new Set<string>();
    for (const topic of cohortTopics) {
      for (const obj of getObjectivesForSyllabusTopic(topic, objectives)) {
        mappedUniqueIds.add(obj.id);
      }
    }

    const officialOutcomesCount = cohortTopics.reduce(
      (sum, topic) => sum + topic.outcomes.length,
      0,
    );

    let originalTeachingCompleted = 0;
    let practiceQuestionsCompleted = 0;
    let independentVerificationCompleted = 0;
    let adaptiveIntegrationCompleted = 0;
    let curriculumReviewCompleted = 0;
    const misplacedOrDriftAlerts: string[] = [];

    for (const obj of cohortObjectives) {
      const flags = obj.completenessFlags;
      const hasTeaching = flags
        ? flags.hasConceptSteps && flags.hasWorkedExampleSteps && flags.hasVisual && flags.hasMisconceptions
        : obj.conceptSteps.length >= 2 &&
          obj.workedExample.steps.length >= 2 &&
          Boolean(obj.visual) &&
          obj.commonMisconceptions.length >= 1;
      if (hasTeaching) originalTeachingCompleted += 1;

      const allItems = [
        ...obj.guidedItems,
        ...obj.independentItems,
        ...(obj.transferItem ? [obj.transferItem] : []),
        ...(obj.retentionItem ? [obj.retentionItem] : []),
      ];
      const hasPractice = flags
        ? flags.hasGuidedItems && flags.hasL0ToL4Hints
        : obj.guidedItems.length >= 1 &&
          allItems.every((item) => Boolean(item.hintLadder?.L0 && item.hintLadder?.L4));
      if (hasPractice) practiceQuestionsCompleted += 1;

      const hasIndependent = flags
        ? flags.hasIndependentItems && flags.hasTransferItem && flags.hasRetentionItem
        : obj.independentItems.length >= 1 &&
          Boolean(obj.transferItem) &&
          Boolean(obj.retentionItem);
      if (hasIndependent) independentVerificationCompleted += 1;

      const hasAdaptive = flags
        ? obj.slpDimensions.length >= 1 &&
          obj.knowledgeComponents.length >= 1 &&
          obj.skills.length >= 1 &&
          Boolean(obj.difficultyVector) &&
          flags.hasEvaluatorConfigured
        : obj.slpDimensions.length >= 1 &&
          obj.knowledgeComponents.length >= 1 &&
          obj.skills.length >= 1 &&
          Boolean(obj.difficultyVector) &&
          allItems.every((item) => Boolean(item.evaluator?.canonicalAnswer));
      if (hasAdaptive) adaptiveIntegrationCompleted += 1;

      const rev = reviewByObj.get(obj.id);
      const effectiveStatus = rev?.status ?? obj.initialReviewStatus;
      if (effectiveStatus === 'validated' || effectiveStatus === 'approved_published') {
        curriculumReviewCompleted += 1;
      }

      if (obj.contentOrigin === 'legacy_demo_needs_remapping' && obj.scopeNote) {
        misplacedOrDriftAlerts.push(`${obj.code}: ${obj.scopeNote}`);
      } else if (obj.scopeNote && obj.id === 'p4_angles_turns') {
        misplacedOrDriftAlerts.push(`${obj.code}: ${obj.scopeNote}`);
      }
    }

    const outstandingGapTopics = cohortTopics
      .filter((topic) => getObjectivesForSyllabusTopic(topic, objectives).length === 0)
      .map((topic) => `${topic.subStrand}: ${topic.topic} (p. ${topic.pdfPage})`);

    const percentTopicsWithContent =
      cohortTopics.length > 0
        ? Math.round((topicsWithContent.length / cohortTopics.length) * 100)
        : 0;

    return {
      cohort: meta.key,
      label: meta.label,
      level: meta.level,
      pathway: meta.pathway,
      pdfPages: meta.pdfPages,
      officialTopicsExtracted: cohortTopics.length,
      topicsInDatabase: cohortTopics.length,
      topicsWithContent: topicsWithContent.length,
      objectivesMapped: mappedUniqueIds.size,
      objectivesCreated: cohortObjectives.length,
      officialOutcomesCount,
      originalTeachingCompleted,
      practiceQuestionsCompleted,
      independentVerificationCompleted,
      adaptiveIntegrationCompleted,
      curriculumReviewCompleted,
      outstandingGapTopics,
      misplacedOrDriftAlerts,
      percentTopicsWithContent,
    };
  });
}
