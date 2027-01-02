export type TutorialVisual =
  | { kind: 'place-value'; digits: string; highlight: number; label: string }
  | { kind: 'bar'; parts: number; filled: number; label: string }
  | { kind: 'angle'; degrees: number; label: string }
  | { kind: 'tiles'; groups: { label: string; count: number }[] }
  | { kind: 'equation'; lines: string[] };

export type TutorialStep = {
  caption: string;
  seconds: number;
  visual: TutorialVisual;
};

export type Tutorial = {
  id: string;
  title: string;
  topic: string;
  level: number;
  pathway: 'common' | 'standard' | 'foundation';
  goal: string;
  steps: TutorialStep[];
};

export const MIN_TUTORIAL_STEPS = 3;
export const MAX_TUTORIAL_STEPS = 8;
export const MAX_STEP_SECONDS = 12;
export const MAX_TUTORIAL_SECONDS = 60;

/**
 * Short animated tutorials drawn by the app itself, so no video file lives in
 * the repository. Each one follows a single curriculum topic at a known level
 * and pathway, and every step is a caption plus one simple picture.
 */
export const tutorials: Tutorial[] = [
  {
    id: 'place-value-1000',
    title: 'Hundreds, tens and ones',
    topic: 'Numbers up to 1000',
    level: 2,
    pathway: 'common',
    goal: 'Read a three-digit number by its hundreds, tens and ones.',
    steps: [
      {
        caption: 'Every digit in a number has its own place.',
        seconds: 5,
        visual: { kind: 'place-value', digits: '352', highlight: 0, label: 'Hundreds, tens, ones' },
      },
      {
        caption: 'The 3 sits in the hundreds place, so it is worth 300.',
        seconds: 6,
        visual: { kind: 'place-value', digits: '352', highlight: 0, label: '3 hundreds = 300' },
      },
      {
        caption: 'The 5 sits in the tens place, so it is worth 50.',
        seconds: 6,
        visual: { kind: 'place-value', digits: '352', highlight: 1, label: '5 tens = 50' },
      },
      {
        caption: 'The 2 sits in the ones place, so it is worth 2.',
        seconds: 6,
        visual: { kind: 'place-value', digits: '352', highlight: 2, label: '2 ones = 2' },
      },
      {
        caption: 'Add the parts and you are back to 352.',
        seconds: 6,
        visual: { kind: 'equation', lines: ['300 + 50 + 2', '= 352'] },
      },
    ],
  },
  {
    id: 'fraction-of-a-whole',
    title: 'Parts of one whole',
    topic: 'Fraction of a Whole',
    level: 2,
    pathway: 'common',
    goal: 'See that a fraction counts equal parts of one whole.',
    steps: [
      {
        caption: 'One whole can be cut into four equal parts.',
        seconds: 5,
        visual: { kind: 'bar', parts: 4, filled: 0, label: 'Four equal parts' },
      },
      {
        caption: 'One part out of four is a quarter.',
        seconds: 5,
        visual: { kind: 'bar', parts: 4, filled: 1, label: '1 of 4 parts = 1/4' },
      },
      {
        caption: 'Three parts out of four is three quarters.',
        seconds: 5,
        visual: { kind: 'bar', parts: 4, filled: 3, label: '3 of 4 parts = 3/4' },
      },
      {
        caption: 'Four parts out of four bring back the whole.',
        seconds: 5,
        visual: { kind: 'bar', parts: 4, filled: 4, label: '4 of 4 parts = 1 whole' },
      },
    ],
  },
  {
    id: 'angles-on-a-line',
    title: 'Angles on a straight line',
    topic: 'Angles',
    level: 4,
    pathway: 'common',
    goal: 'Find a missing angle on a straight line.',
    steps: [
      {
        caption: 'A quarter turn is a right angle of 90 degrees.',
        seconds: 5,
        visual: { kind: 'angle', degrees: 90, label: '90 degrees' },
      },
      {
        caption: 'Two right angles make a straight line.',
        seconds: 5,
        visual: { kind: 'angle', degrees: 180, label: '90 + 90 = 180 degrees' },
      },
      {
        caption: 'So the angles on a straight line add to 180 degrees.',
        seconds: 6,
        visual: { kind: 'angle', degrees: 35, label: 'One part is 35 degrees' },
      },
      {
        caption: 'Take 35 from 180 and the other angle is 145 degrees.',
        seconds: 7,
        visual: { kind: 'equation', lines: ['180 − 35 = 145', 'the other angle is 145°'] },
      },
    ],
  },
  {
    id: 'fraction-and-division',
    title: 'A fraction is a division',
    topic: 'Fraction and Division',
    level: 5,
    pathway: 'standard',
    goal: 'Write a division as a fraction and a fraction as a division.',
    steps: [
      {
        caption: 'Share 3 cakes between 4 children.',
        seconds: 5,
        visual: { kind: 'tiles', groups: [{ label: 'cakes', count: 3 }, { label: 'children', count: 4 }] },
      },
      {
        caption: 'Each child gets three quarters of a cake.',
        seconds: 6,
        visual: { kind: 'bar', parts: 4, filled: 3, label: '3 ÷ 4 = 3/4' },
      },
      {
        caption: 'The top number is divided by the bottom number.',
        seconds: 6,
        visual: { kind: 'equation', lines: ['3 ÷ 4 = 3/4', '2 ÷ 5 = 2/5'] },
      },
      {
        caption: 'The same rule works for every fraction.',
        seconds: 5,
        visual: { kind: 'equation', lines: ['a ÷ b = a/b'] },
      },
    ],
  },
  {
    id: 'ratio-simplest-form',
    title: 'Ratio in simplest form',
    topic: 'Ratio',
    level: 6,
    pathway: 'standard',
    goal: 'Simplify a ratio by dividing both parts by the same number.',
    steps: [
      {
        caption: 'There are 6 red beads and 9 blue beads.',
        seconds: 5,
        visual: { kind: 'tiles', groups: [{ label: 'red beads', count: 6 }, { label: 'blue beads', count: 9 }] },
      },
      {
        caption: 'The ratio of red to blue is 6 to 9.',
        seconds: 5,
        visual: { kind: 'equation', lines: ['red : blue', '6 : 9'] },
      },
      {
        caption: 'Both parts divide by 3, so the ratio becomes 2 to 3.',
        seconds: 7,
        visual: { kind: 'equation', lines: ['6 ÷ 3 = 2', '9 ÷ 3 = 3', '6 : 9 = 2 : 3'] },
      },
      {
        caption: 'The simplest form keeps the same comparison.',
        seconds: 6,
        visual: { kind: 'tiles', groups: [{ label: 'red beads', count: 2 }, { label: 'blue beads', count: 3 }] },
      },
    ],
  },
  {
    id: 'percentage-of-an-amount',
    title: 'Percentage of an amount',
    topic: 'Percentage',
    level: 6,
    pathway: 'standard',
    goal: 'Find a percentage of an amount in two steps.',
    steps: [
      {
        caption: 'Percent means out of one hundred.',
        seconds: 5,
        visual: { kind: 'bar', parts: 100, filled: 20, label: '20% = 20/100' },
      },
      {
        caption: 'So 20% of 60 is twenty hundredths of 60.',
        seconds: 6,
        visual: { kind: 'equation', lines: ['20% of 60', '= 20/100 × 60'] },
      },
      {
        caption: 'Multiply and the answer is 12.',
        seconds: 6,
        visual: { kind: 'equation', lines: ['20/100 × 60 = 12'] },
      },
      {
        caption: 'A quick check: 10% of 60 is 6, so 20% is 12.',
        seconds: 7,
        visual: { kind: 'bar', parts: 100, filled: 20, label: '20% of 60 = 12' },
      },
    ],
  },
  {
    id: 'algebra-expression',
    title: 'Writing an expression',
    topic: 'Algebra',
    level: 6,
    pathway: 'standard',
    goal: 'Write a simple expression and work out its value.',
    steps: [
      {
        caption: 'Picture two x tiles and three unit tiles.',
        seconds: 5,
        visual: { kind: 'tiles', groups: [{ label: 'x tiles', count: 2 }, { label: 'unit tiles', count: 3 }] },
      },
      {
        caption: 'We write that as 2x + 3.',
        seconds: 5,
        visual: { kind: 'equation', lines: ['2x + 3'] },
      },
      {
        caption: 'If x is 4, replace x with 4.',
        seconds: 6,
        visual: { kind: 'equation', lines: ['x = 4', '2(4) + 3'] },
      },
      {
        caption: 'Work it out and the value is 11.',
        seconds: 6,
        visual: { kind: 'equation', lines: ['2(4) + 3 = 11'] },
      },
    ],
  },
];

export function tutorialPathway(
  level: number,
  pathway: 'standard' | 'foundation' | null,
): Tutorial['pathway'] {
  return level >= 5 ? pathway ?? 'standard' : 'common';
}

export function tutorialSeconds(tutorial: Tutorial): number {
  return tutorial.steps.reduce((total, step) => total + step.seconds, 0);
}

export function tutorialDurationLabel(tutorial: Tutorial): string {
  const total = tutorialSeconds(tutorial);
  if (total < 60) return `${total} seconds`;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return seconds === 0 ? `${minutes} minute${minutes === 1 ? '' : 's'}` : `${minutes} min ${seconds} s`;
}

export function findTutorial(id: string): Tutorial | null {
  return tutorials.find((tutorial) => tutorial.id === id) ?? null;
}

/** Tutorials a child at this level and pathway can watch, in topic order. */
export function tutorialsFor(
  level: number,
  pathway: 'standard' | 'foundation' | null,
): Tutorial[] {
  const wanted = tutorialPathway(level, pathway);
  return tutorials.filter((tutorial) => tutorial.level === level && tutorial.pathway === wanted);
}

/** Every level that has at least one tutorial, from lowest to highest. */
export function tutorialLevels(): number[] {
  return [...new Set(tutorials.map((tutorial) => tutorial.level))].sort((a, b) => a - b);
}
