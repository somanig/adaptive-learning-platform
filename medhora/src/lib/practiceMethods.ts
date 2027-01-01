export type PracticeMethodId =
  | 'visual'
  | 'guided'
  | 'independent'
  | 'error-detective'
  | 'puzzle'
  | 'real-world'
  | 'two-ways'
  | 'mastery';

export type PracticeQuestion = {
  text: string;
  format: 'numeric' | 'multiple_choice';
  answer: string;
  steps: string[];
  difficulty: string;
  misconceptionTag: string;
  choices?: string[];
};

export type PracticeMethod = {
  id: PracticeMethodId;
  name: string;
  description: string;
  questionCount: number;
  stepsWhen: 'wrong' | 'always';
};

export type PracticePresentation = {
  prompt: string;
  hint: string | null;
  visualLeft: string | null;
  visualRight: string | null;
  learnerClaim: string | null;
  secondStrategy: string | null;
};

export const practiceMethods: PracticeMethod[] = [
  {
    id: 'visual',
    name: 'Visual models',
    description: 'See the relationship using a simple visual model before solving.',
    questionCount: 3,
    stepsWhen: 'wrong',
  },
  {
    id: 'guided',
    name: 'Guided learning',
    description: 'Get a helpful hint, then work through the question step by step.',
    questionCount: 3,
    stepsWhen: 'always',
  },
  {
    id: 'independent',
    name: 'Independent practice',
    description: 'Solve questions on your own and check your understanding.',
    questionCount: 5,
    stepsWhen: 'wrong',
  },
  {
    id: 'error-detective',
    name: 'Find the mistake',
    description: 'Check a learner’s claim, spot the error and enter the correct answer.',
    questionCount: 3,
    stepsWhen: 'always',
  },
  {
    id: 'puzzle',
    name: 'Puzzle challenge',
    description: 'Approach the same topic as a short reasoning challenge.',
    questionCount: 3,
    stepsWhen: 'wrong',
  },
  {
    id: 'real-world',
    name: 'Real-world problems',
    description: 'Connect the topic to a practical everyday situation.',
    questionCount: 3,
    stepsWhen: 'always',
  },
  {
    id: 'two-ways',
    name: 'Solve it two ways',
    description: 'Compare two strategies and understand why they both work.',
    questionCount: 3,
    stepsWhen: 'always',
  },
  {
    id: 'mastery',
    name: 'Mastery quiz',
    description: 'A longer mixed challenge to check how well you can apply the topic.',
    questionCount: 10,
    stepsWhen: 'wrong',
  },
];

function incorrectClaim(question: PracticeQuestion): string | null {
  if (question.format === 'multiple_choice') {
    const alternative = question.choices?.find((choice) => choice !== question.answer);
    return alternative ?? null;
  }
  const value = Number(question.answer);
  if (!Number.isFinite(value)) return null;
  const offset = Math.max(1, Math.abs(value) * 0.1);
  const wrong = value + offset;
  return Number.isInteger(value) ? String(Math.round(wrong)) : String(Number(wrong.toFixed(2)));
}

export function presentPracticeQuestion(
  question: PracticeQuestion,
  method: PracticeMethodId,
  topic: string,
): PracticePresentation {
  const algebra = topic.toLowerCase() === 'algebra';
  const equation = question.text.match(/^Solve for x:\\s*(x\\s*[+-]\\s*\\d+\\s*=\\s*\\d+)$/i)?.[1] ?? null;
  let prompt = question.text;
  let hint: string | null = null;
  let visualLeft: string | null = null;
  let visualRight: string | null = null;
  let learnerClaim: string | null = null;
  let secondStrategy: string | null = null;

  if (method === 'visual') {
    if (algebra && equation) {
      const sides = equation.split('=');
      visualLeft = sides[0]?.trim() ?? null;
      visualRight = sides[1]?.trim() ?? null;
      hint = 'Think of the equation as a balanced scale. Whatever you do to one side, do to the other side too.';
    } else {
      hint = 'Picture the quantities, groups or relationships in the question. A quick sketch or model may help.';
    }
  } else if (method === 'guided') {
    hint = algebra
      ? 'What operation is being applied to x? Which inverse operation would undo it?'
      : 'First identify what the question gives you and what it asks you to find. Then choose a suitable operation.';
  } else if (method === 'error-detective') {
    const claim = incorrectClaim(question);
    if (claim !== null) {
      learnerClaim = claim;
      prompt = `A learner says the answer to this question is shown below: ${question.text} Check the claim, then enter the correct answer.`;
    } else {
      hint = 'Check each step carefully. Look for an operation, fact or assumption that does not follow.';
    }
  } else if (method === 'puzzle') {
    prompt = `Puzzle challenge: use the clues in this question to work out the missing value. ${question.text}`;
    hint = 'Try working backwards from what you know. You can use a diagram, a number sentence or a table.';
  } else if (method === 'real-world') {
    if (algebra && equation) {
      const match = equation.match(/^x\\s*([+-])\\s*(\\d+)\\s*=\\s*(\\d+)$/);
      if (match) {
        const operation = match[1] === '+' ? 'is increased by' : 'is reduced by';
        prompt = `A number ${operation} ${match[2]} to make ${match[3]}. What was the original number?`;
        hint = 'Let the unknown amount be x. Write a number sentence, then use the inverse operation.';
      }
    } else {
      hint = 'Think of a familiar situation where these quantities or measurements might appear. What information is important, and what are you trying to find?';
    }
  } else if (method === 'two-ways') {
    secondStrategy = algebra && equation
      ? `Missing-number method: ask what number plus the known amount makes ${equation.split('=')[1]?.trim()}. Work backwards using the inverse operation, then check by substitution.`
      : 'Representation method: draw or organise the information in a diagram or table, then solve using the relationships shown.';
    hint = 'After finding your answer, check it using a different representation or operation.';
  }

  return { prompt, hint, visualLeft, visualRight, learnerClaim, secondStrategy };
}
