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

export type VisualModel = {
  kind: 'balance' | 'number-line' | 'equal-groups' | 'fraction-parts' | 'area-array' | 'ratio-bars' | 'place-value' | 'percentage-bar' | 'equal-share' | 'rate-table' | 'volume-layer' | 'angle-line' | 'factor-check' | 'reasoning-map';
  title: string;
  left: string;
  right: string;
  explanation: string;
};

export type PracticePresentation = {
  prompt: string;
  hint: string | null;
  visualModel: VisualModel | null;
  learnerClaim: string | null;
  secondStrategy: string | null;
  methodTask: string;
  reflectionPrompt: string | null;
};

export const practiceMethods: PracticeMethod[] = [
  { id: 'visual', name: 'Visual models', description: 'Build a picture of the quantities and how they relate.', questionCount: 3, stepsWhen: 'wrong' },
  { id: 'guided', name: 'Guided learning', description: 'Use a sequence of small prompts to work through the idea.', questionCount: 3, stepsWhen: 'always' },
  { id: 'independent', name: 'Independent practice', description: 'Try each question without hints, then review your working.', questionCount: 5, stepsWhen: 'wrong' },
  { id: 'error-detective', name: 'Find the mistake', description: 'Evaluate a worked claim and correct the mathematical result.', questionCount: 3, stepsWhen: 'always' },
  { id: 'puzzle', name: 'Puzzle challenge', description: 'Work backwards from a clue and explain the missing value.', questionCount: 3, stepsWhen: 'wrong' },
  { id: 'real-world', name: 'Real-world problems', description: 'Connect the mathematics to a practical situation.', questionCount: 3, stepsWhen: 'always' },
  { id: 'two-ways', name: 'Solve it two ways', description: 'Compare two mathematical strategies for the same question.', questionCount: 3, stepsWhen: 'always' },
  { id: 'mastery', name: 'Mastery quiz', description: 'Complete a longer set across the selected topic and review the result.', questionCount: 10, stepsWhen: 'wrong' },
];

function visualFor(question: PracticeQuestion, topic: string): VisualModel {
  const text = question.text;
  let match = text.match(/^Solve for x:\s*(x\s*[+-]\s*\d+\s*=\s*\d+)$/i);
  if (match) {
    const [left = '', right = ''] = (match[1] ?? '').split('=').map((part) => part.trim());
    return { kind: 'balance', title: 'Balanced equation', left, right, explanation: 'The two sides are equal. Keep the balance by doing the same operation to both sides.' };
  }
  match = text.match(/^What is (\d+) \+ (\d+)\?$/);
  if (match) return { kind: 'number-line', title: 'Addition jump', left: match[1]!, right: match[2]!, explanation: 'Start at the first number, then make a forward jump by the second number.' };
  match = text.match(/^What is (\d+) - (\d+)\?$/);
  if (match) return { kind: 'number-line', title: 'Subtraction jump', left: match[1]!, right: match[2]!, explanation: 'Start at the larger number and move backwards by the amount being subtracted.' };
  match = text.match(/^What is (\d+) × (10|100|1000)\?$/);
  if (match) return { kind: 'place-value', title: 'Place-value shift', left: match[1]!, right: `× ${match[2]}`, explanation: 'Multiplying by 10, 100 or 1,000 changes the place value of each digit.' };
  match = text.match(/^What is (\d+) × (\d+)\?$/);
  if (match) return { kind: 'equal-groups', title: 'Equal groups', left: match[1]!, right: match[2]!, explanation: 'Think of the first number as the number of equal groups and the second as the amount in each group.' };
  match = text.match(/^What is (\d+)\/(\d+) of (\d+)\?$/);
  if (match) return { kind: 'fraction-parts', title: 'Fraction of a set', left: `${match[1]} of ${match[2]} equal parts`, right: match[3]!, explanation: 'Split the whole into the denominator number of equal groups, then take the numerator number of groups.' };
  match = text.match(/^What is (\d+)\/(\d+) \+ (\d+)\/(\d+)\?$/);
  if (match) return { kind: 'fraction-parts', title: 'Fraction parts', left: `${match[1]}/${match[2]}`, right: `${match[3]}/${match[4]}`, explanation: 'The denominators show the size of the equal parts. Combine the matching parts, then simplify if needed.' };
  match = text.match(/^A rectangle (?:has length (\d+) cm and width (\d+) cm\. What is its area|is (\d+) cm long and (\d+) cm wide\. (?:Find|What is) its area)/i);
  if (match) { const length = match[1] ?? match[3]; const width = match[2] ?? match[4]; return { kind: 'area-array', title: 'Rectangle array', left: `${length} columns`, right: `${width} rows`, explanation: 'Area counts the square units covering the inside: rows multiplied by columns.' }; }
  match = text.match(/^Divide (\d+) in the ratio (\d+):(\d+)\. What is the first part\?$/);
  if (match) return { kind: 'ratio-bars', title: 'Ratio parts', left: `${match[2]} equal parts`, right: `${match[3]} equal parts`, explanation: 'Add the ratio parts to find the total number of equal units, then share the total.' };
  match = text.match(/^What is (\d+)% of (\d+)\?$/);
  if (match) return { kind: 'percentage-bar', title: 'Percentage of a whole', left: `${match[1]}%`, right: `${match[2]} is the whole`, explanation: 'Think of the whole as 100 equal percent units, then find the requested share.' };
  match = text.match(/^What is the average of ([\d, ]+)\?$/);
  if (match) return { kind: 'equal-share', title: 'Equal-share model', left: match[1]!, right: 'Same amount each', explanation: 'Combine all values, then share the total equally across the number of values.' };
  match = text.match(/^A cyclist travels (\d+) km in (\d+) hours\. What is the average speed/i);
  if (match) return { kind: 'rate-table', title: 'Distance and time', left: `${match[1]} km`, right: `${match[2]} hours`, explanation: 'Average speed compares distance with time: divide the distance by the time taken.' };
  match = text.match(/^A cuboid has length (\d+) cm, width (\d+) cm and height (\d+) cm/i);
  if (match) return { kind: 'volume-layer', title: 'Cuboid layers', left: `${match[1]} × ${match[2]} squares per layer`, right: `${match[3]} layers`, explanation: 'Find the number of unit cubes in one layer, then multiply by the number of layers.' };
  match = text.match(/^Two angles lie on a straight line\. One angle is (\d+)°/i);
  if (match) return { kind: 'angle-line', title: 'Angles on a straight line', left: `${match[1]}°`, right: '180° total', explanation: 'Angles on a straight line add to 180 degrees. Find the missing part of the whole.' };
  match = text.match(/^Is (\d+) a factor of (\d+)\?/i);
  if (match) return { kind: 'factor-check', title: 'Factor check', left: match[2]!, right: `÷ ${match[1]}`, explanation: 'A factor divides a number exactly, leaving no remainder.' };
  return {
    kind: 'reasoning-map',
    title: `${topic} relationship map`,
    left: 'What is given?',
    right: 'What must be found?',
    explanation: 'Organise the known information, label the unknown, and show how the quantities are connected before calculating.',
  };
}

function incorrectClaim(question: PracticeQuestion): string | null {
  if (question.format === 'multiple_choice') return question.choices?.find((choice) => choice !== question.answer) ?? null;

  // Keep common measurement and currency units attached to the distractor.
  // Time strings such as "10:00 am" and non-numeric answers are deliberately
  // excluded rather than being turned into misleading numeric claims.
  const match = question.answer.match(/^(\\s*(?:S\\$|[$£€])?\\s*)(-?\\d+(?:,\\d{3})*(?:\\.\\d+)?)(\\s*(?:cm(?:²|³)?|mm|km(?:\\/h)?|m|kg|g|L|ml|°|hours?|minutes?)?)$/i);
  if (!match) return null;

  const numericText = match[2]!.replace(/,/g, '');
  const value = Number(numericText);
  if (!Number.isFinite(value)) return null;

  const decimalPlaces = numericText.includes('.') ? numericText.split('.')[1]!.length : 0;
  const step = decimalPlaces > 0 ? 10 ** -decimalPlaces : 1;
  const wrong = value + step;
  const formatted = decimalPlaces > 0
    ? wrong.toFixed(decimalPlaces)
    : String(Math.round(wrong));
  const withGrouping = numericText.includes(',')
    ? Number(formatted).toLocaleString('en-US', { minimumFractionDigits: decimalPlaces, maximumFractionDigits: decimalPlaces })
    : formatted;

  return `${match[1] ?? ''}${withGrouping}${match[3] ?? ''}`;
}

function alternativeStrategy(question: PracticeQuestion): string {
  const text = question.text;
  let match = text.match(/^What is (\d+) × (\d+)\?$/);
  if (match) return `Use repeated addition: add ${match[1]} groups of ${match[2]}, then compare the total with your multiplication result.`;
  match = text.match(/^What is (\d+) ÷ (\d+)\?$/);
  if (match) return `Use the inverse operation: find the number that multiplied by ${match[2]} gives ${match[1]}.`;
  match = text.match(/^What is (\d+) \+ (\d+)\?$/);
  if (match) return `Use compensation: add ${match[2]} to ${match[1]}, or make a nearby ten/hundred first and adjust.`;
  match = text.match(/^What is (\d+)\/(\d+) of (\d+)\?$/);
  if (match) return `Find one equal part first by dividing ${match[3]} by ${match[2]}, then multiply that part by ${match[1]}.`;
  match = text.match(/^What is (\d+) - (\d+)\?$/);
  if (match) return `Use addition to check: add the answer to ${match[2]} and see whether you get ${match[1]}.`;
  match = text.match(/^What is (\d+)% of (\d+)\?$/);
  if (match) return `Find 10% first by dividing ${match[2]} by 10, then scale that amount to ${match[1]}%.`;
  match = text.match(/^What is (\d+)\/(\d+) \+ (\d+)\/(\d+)\?$/);
  if (match) return 'Draw equal-sized fraction parts or use a common denominator, then add the matching parts.';
  if (/perimeter/i.test(text)) return 'Trace the outside boundary and add every side length. Check that each side is counted once.';
  if (/area/i.test(text)) return 'Count square units in rows and columns, or split the shape into smaller rectangles and combine their areas.';
  if (/average speed|\bkm in \d+ hours/i.test(text)) return 'Use a distance-time table and check the result by multiplying speed by time to recover the distance.';
  if (/average/i.test(text)) return 'Balance the values around a central amount: the mean is the equal share each value would receive.';
  if (/ratio/i.test(text)) return 'Use a bar model: draw one equal unit for each ratio part, then scale the units to match the total.';
  if (/average speed|\bkm in \d+ hours/i.test(text)) return 'Use a distance-time table and check the result by multiplying speed by time to recover the distance.';
  if (/cuboid|volume/i.test(text)) return 'Find the area of one rectangular layer first, then multiply by the number of layers.';
  if (/angle|straight line/i.test(text)) return 'Use the fact that angles on a straight line total 180°, then check by adding both angles.';
  if (/factor/i.test(text)) return 'Use the inverse check: divide the number by the proposed factor and see whether the quotient is a whole number.';
  return 'Represent the same information in a different way, such as a labelled diagram, table, number sentence or inverse operation. Check that both methods preserve the same quantities.';
}

export function presentPracticeQuestion(
  question: PracticeQuestion,
  method: PracticeMethodId,
  topic: string,
): PracticePresentation {
  let prompt = question.text;
  let hint: string | null = null;
  let visualModel: VisualModel | null = null;
  let learnerClaim: string | null = null;
  let secondStrategy: string | null = null;
  let methodTask = '';
  let reflectionPrompt: string | null = null;

  switch (method) {
    case 'visual':
      visualModel = visualFor(question, topic);
      hint = visualModel.explanation;
      methodTask = 'Use the model to explain how the quantities are connected before entering your answer.';
      reflectionPrompt = 'Which part of the model helped you decide what to do?';
      break;
    case 'guided':
      hint = question.steps[0] ?? 'Identify the information given and what the question asks you to find.';
      methodTask = 'Guided steps: first identify the known values, next choose the operation, then calculate and check.';
      reflectionPrompt = 'Which step made the answer clear?';
      break;
    case 'independent':
      methodTask = 'Work it out independently. No hint is shown before you answer; the worked solution appears when you need to review.';
      break;
    case 'error-detective': {
      const claim = incorrectClaim(question);
      if (claim !== null) {
        learnerClaim = claim;
        prompt = `A learner gives the answer ${claim} to this question: ${question.text} Decide whether the claim is correct, then enter the correct answer.`;
        methodTask = 'Detect the error: compare the claim with the question, identify the incorrect result, and correct it.';
      } else {
        hint = 'Check the operation, the values substituted and whether the result answers the question asked.';
        methodTask = 'Inspect the worked steps and look for the first statement that does not follow.';
      }
      reflectionPrompt = 'What check would help you catch this mistake next time?';
      break;
    }
    case 'puzzle':
      prompt = `Puzzle: can you work out the missing value? ${question.text}`;
      hint = question.steps.length > 1 ? `Clue: ${question.steps[0]}` : 'Start with the relationship between the known values and the missing value.';
      methodTask = 'Treat the known information as clues. Work backwards or test a sensible value, then verify it.';
      reflectionPrompt = 'Which clue was most useful?';
      break;
    case 'real-world': {
      methodTask = 'Name the quantities and their units. Decide which mathematical relationship represents the situation, then solve.';
      const addition = question.text.match(/^What is (\d+) \+ (\d+)\?$/);
      const subtraction = question.text.match(/^What is (\d+) - (\d+)\?$/);
      const multiplication = question.text.match(/^What is (\d+) × (\d+)\?$/);
      const division = question.text.match(/^What is (\d+) ÷ (\d+)\?$/);
      const fractionOf = question.text.match(/^What is (\d+)\/(\d+) of (\d+)\?$/);
      const percentageOf = question.text.match(/^What is (\d+)% of (\d+)\?$/);
      const ratioShare = question.text.match(/^Divide (\d+) in the ratio (\d+):(\d+)\. What is the first part\?$/);
      const equation = question.text.match(/^Solve for x:\s*x\s*([+-])\s*(\d+)\s*=\s*(\d+)$/i);
      if (equation) {
        prompt = `A number is ${equation[1] === '+' ? 'increased' : 'reduced'} by ${equation[2]} and the result is ${equation[3]}. What was the starting number?`;
      } else if (addition) {
        prompt = `A class has ${addition[1]} storybooks and receives ${addition[2]} more. How many storybooks are there now?`;
      } else if (subtraction) {
        prompt = `A library has ${subtraction[1]} books and lends out ${subtraction[2]}. How many books remain?`;
      } else if (multiplication) {
        prompt = `There are ${multiplication[1]} trays with ${multiplication[2]} buns on each tray. How many buns are there altogether?`;
      } else if (division) {
        prompt = `A teacher shares ${division[1]} cards equally among ${division[2]} groups. How many cards does each group receive?`;
      } else if (fractionOf) {
        prompt = `A school has ${fractionOf[3]} pupils. ${fractionOf[1]}/${fractionOf[2]} of them join a club. How many pupils join the club?`;
      } else if (percentageOf) {
        prompt = `A shop offers a ${percentageOf[1]}% discount on an item costing ${percentageOf[2]}. How much money is the discount?`;
      } else if (ratioShare) {
        prompt = `A total of ${ratioShare[1]} counters is shared between two teams in the ratio ${ratioShare[2]}:${ratioShare[3]}. How many counters does the first team receive?`;
      }
      hint = 'Draw or describe the situation, label the unknown quantity, and write a number sentence before calculating.';
      reflectionPrompt = 'Where might this same relationship appear in everyday life?';
      break;
    }
    case 'two-ways':
      secondStrategy = alternativeStrategy(question);
      hint = 'Solve the question once, then use the alternative strategy below to check that the result agrees.';
      methodTask = 'Compare the two approaches. Both should preserve the same quantities and lead to the same result.';
      reflectionPrompt = 'Which strategy felt clearer, and why?';
      break;
    case 'mastery':
      methodTask = 'Apply the topic confidently without hints. After the answer, review any working and look for a method you can reuse.';
      reflectionPrompt = 'What idea from this question could help with another question in this topic?';
      break;
  }
  return { prompt, hint, visualModel, learnerClaim, secondStrategy, methodTask, reflectionPrompt };
}
