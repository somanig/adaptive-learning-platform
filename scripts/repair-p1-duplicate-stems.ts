import {
  existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync,
} from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';

type DraftQuestion = {
  questionId: string;
  microTopicId: string;
  difficultyLevel: number;
  purpose: string;
  format: string;
  prompt: string;
  answer: string;
  workedSolution: string;
  hintLadder: Record<string, string>;
  evaluator: { canonicalAnswer: string; acceptedEquivalentAnswers?: string[]; [key: string]: unknown };
  options: unknown[];
  misconceptionTags?: string[];
  difficulty: Record<string, number>;
  [key: string]: unknown;
};
type DraftBatch = { questions: DraftQuestion[]; [key: string]: unknown };
type Variant = { promptNumbers: number[]; answer: string; workedSolution: string; prompt?: string; options?: Array<{ id: string; label: string }> };
type FileBatch = { path: string; batch: DraftBatch; changed: boolean };

const ROOT = join(process.cwd(), 'content', 'drafts', 'question-bank');
const AUDIT_PATH = join(process.cwd(), 'content', 'reports', 'p1-duplicate-stem-repair-audit.json');

function collectJsonFiles(directory: string): string[] {
  return readdirSync(directory).sort().flatMap((entry) => {
    const fullPath = join(directory, entry);
    return statSync(fullPath).isDirectory()
      ? collectJsonFiles(fullPath)
      : fullPath.endsWith('.json') ? [fullPath] : [];
  });
}
function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function replacePromptNumbers(prompt: string, numbers: number[]): string {
  let index = 0;
  const replaced = prompt.replace(/\d+/g, () => {
    const value = numbers[index++];
    if (value === undefined) throw new Error('Prompt number replacement overflow.');
    return String(value);
  });
  if (index !== numbers.length) {
    throw new Error('Expected ' + numbers.length + ' prompt numbers but replaced ' + index + '.');
  }
  return replaced;
}
function addConceptCandidates(question: DraftQuestion): Variant[] {
  const limit = question.difficultyLevel <= 3 ? 10 : question.difficultyLevel <= 7 ? 15 : 20;
  const numberLine = /number line|forward|counting forward|starts on space|begin at/i.test(question.prompt);
  const variants: Variant[] = [];
  if (numberLine) {
    const templates = [
      (a: number, b: number) => 'On a number line, start at ' + a + ' and move forward ' + b + ' steps. Where do you land?',
      (a: number, b: number) => 'A token starts on space ' + a + ' and moves forward ' + b + ' spaces. Which space does it reach?',
      (a: number, b: number) => 'Begin at ' + a + '. Count on ' + b + ' steps. What is the endpoint?',
      (a: number, b: number) => 'What number do you reach when you count forward ' + b + ' from ' + a + '?',
      (a: number, b: number) => 'Start from ' + a + ' and make ' + b + ' one-step jumps. What is the final number?',
    ];
    for (let a = 0; a <= limit; a += 1) {
      for (let b = 0; a + b <= limit; b += 1) {
        if (a + b === 0) continue;
        for (const template of templates) {
          const total = a + b;
          variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: String(total),
            workedSolution: 'Start at ' + a + ' and move forward ' + b + ' steps. You land on ' + total + '.' });
        }
      }
    }
  } else {
    const templates = [
      (a: number, b: number) => 'There are ' + a + ' objects in one group and ' + b + ' in another. How many are there altogether?',
      (a: number, b: number) => 'A tray has ' + a + ' counters. Add ' + b + ' more counters. How many are there now?',
      (a: number, b: number) => 'Join ' + a + ' shells with ' + b + ' shells. What is the total?',
      (a: number, b: number) => 'A collection has ' + a + ' items and receives ' + b + ' more. Find the new total.',
      (a: number, b: number) => 'A class collects ' + a + ' books and ' + b + ' more books. How many books are collected?',
      (a: number, b: number) => 'A toy shelf holds ' + a + ' cars and ' + b + ' buses. How many vehicles are there altogether?',
      (a: number, b: number) => 'What is the total when ' + a + ' and ' + b + ' are joined?',
      (a: number, b: number) => 'Find the sum of ' + a + ' and ' + b + '.',
    ];
    for (let a = 0; a <= limit; a += 1) {
      for (let b = 0; a + b <= limit; b += 1) {
        if (a + b === 0) continue;
        for (const template of templates) {
          const total = a + b;
          variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: String(total),
            workedSolution: 'Join the two parts: ' + a + ' + ' + b + ' = ' + total + '. The total is ' + total + '.' });
        }
      }
    }
  }
  return variants;
}
function addWithin20Candidates(question: DraftQuestion): Variant[] {
  const limit = question.difficultyLevel <= 3 ? 10 : 20;
  const variants: Variant[] = [];
  const threeNumbers = /three|three groups|three one-digit numbers/i.test(question.prompt);
  const makeTen = /make 10|making 10|bond to make 10/i.test(question.prompt);

  if (threeNumbers) {
    const templates = [
      (a: number, b: number, d: number) => 'Add these three numbers: ' + a + ' + ' + b + ' + ' + d + '.',
      (a: number, b: number, d: number) => 'Find the total of ' + a + ', ' + b + ' and ' + d + '.',
      (a: number, b: number, d: number) => 'Three groups have ' + a + ', ' + b + ' and ' + d + ' items. How many items are there altogether?',
      (a: number, b: number, d: number) => 'A class collects ' + a + ', ' + b + ' and ' + d + ' cards. How many cards are collected?',
    ];
    for (let a = 1; a <= limit; a += 1) {
      for (let b = 1; a + b < limit; b += 1) {
        for (let d = 1; a + b + d <= limit; d += 1) {
          const total = a + b + d;
          for (const template of templates) variants.push({ promptNumbers: [a, b, d], prompt: template(a, b, d), answer: String(total),
            workedSolution: 'Add the three numbers: ' + a + ' + ' + b + ' + ' + d + ' = ' + total + '.' });
        }
      }
    }
    return variants;
  }

  if (makeTen) {
    const templates = [
      (a: number, b: number) => 'Use a number bond to make 10: what is ' + a + ' + ' + b + '?',
      (a: number, b: number) => 'Which two numbers make 10 when ' + a + ' is joined with ' + b + '?',
      (a: number, b: number) => 'Complete the pair that makes 10: ' + a + ' + ' + b + '.',
      (a: number, b: number) => 'Which addition sentence shows that ' + a + ' + ' + b + ' makes 10?',
    ];
    for (let a = 1; a <= 9; a += 1) {
      const b = 10 - a;
      for (const template of templates) variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: '10',
        workedSolution: a + ' + ' + b + ' = 10. These two numbers make 10.' });
    }
    return variants;
  }

  const templates = [
    (a: number, b: number) => 'Start at ' + a + ' and count on ' + b + ' more. What total do you reach?',
    (a: number, b: number) => 'Use a known addition fact to find the total of ' + a + ' and ' + b + '.',
    (a: number, b: number) => 'Use a doubles or near-doubles fact to work out ' + a + ' + ' + b + '.',
    (a: number, b: number) => 'A number card shows ' + a + '. Add ' + b + ' by counting on. What is the sum?',
    (a: number, b: number) => 'Which total is made by combining ' + a + ' and ' + b + '?',
    (a: number, b: number) => 'Find ' + a + ' + ' + b + ' using a doubles fact or a nearby doubles fact.',
    (a: number, b: number) => 'At the school fair, ' + a + ' objects are joined with ' + b + ' more. Find the total.',
    (a: number, b: number) => 'Two trays contain ' + a + ' and ' + b + ' tokens. What is the combined total?',
    (a: number, b: number) => 'Recall the addition fact: what is ' + a + ' + ' + b + '?',
  ];
  for (let a = 1; a < limit; a += 1) {
    for (let b = 1; a + b <= limit; b += 1) {
      const total = a + b;
      for (const template of templates) variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: String(total),
        workedSolution: 'Start with ' + a + ' and count on ' + b + ': ' + a + ' + ' + b + ' = ' + total + '.' });
    }
  }
  return variants;
}
function addSub100Candidates(question: DraftQuestion): Variant[] {
  const tags = question.misconceptionTags ?? [];
  const subtract = tags.some((tag) => /subtraction/i.test(tag))
    || /−|\bminus\b|subtract|take away|taken away|removed|used|loses|remain|left/i.test(question.prompt);
  const level = question.difficultyLevel;
  const variants: Variant[] = [];
  const templates = subtract
    ? [
      (a: number, b: number, result: number) => 'Calculate ' + a + ' − ' + b + '. Show the correct place-value columns in your working.',
      (a: number, b: number, result: number) => 'Use the tens and ones columns to work out ' + a + ' − ' + b + '.',
      (a: number, b: number, result: number) => 'A base-ten model shows ' + a + '. Take away ' + b + '. What number does the model show?',
      (a: number, b: number, result: number) => 'There are ' + a + ' items. ' + b + ' are taken away. How many remain?',
      (a: number, b: number, result: number) => 'A collection has ' + a + ' items and ' + b + ' are used. Find the amount left.',
      (a: number, b: number, result: number) => 'Use place value to work out the result of ' + a + ' − ' + b + '.',
      (a: number, b: number, result: number) => 'A number card shows ' + a + '. Take away ' + b + ' using tens and ones. What is the result?',
    ]
    : [
      (a: number, b: number, result: number) => 'Calculate ' + a + ' + ' + b + '. Show the correct place-value columns in your working.',
      (a: number, b: number, result: number) => 'Use the tens and ones columns to work out ' + a + ' + ' + b + '.',
      (a: number, b: number, result: number) => 'A base-ten model shows ' + a + '. Add ' + b + '. What number does the model show?',
      (a: number, b: number, result: number) => 'There are ' + a + ' items. ' + b + ' more are added. How many are there altogether?',
      (a: number, b: number, result: number) => 'A collection has ' + a + ' items and receives ' + b + ' more. Find the new total.',
      (a: number, b: number, result: number) => 'Use place value to work out the result of ' + a + ' + ' + b + '.',
      (a: number, b: number, result: number) => 'A number card shows ' + a + '. Add ' + b + ' using tens and ones. What is the result?',
    ];

  for (let tens = 1; tens <= 9; tens += 1) {
    for (let ones = 0; ones <= 9; ones += 1) {
      const first = tens * 10 + ones;
      const amounts = level <= 3
        ? Array.from({ length: 9 }, (_, i) => i + 1)
        : level <= 7
          ? [...Array.from({ length: 9 }, (_, i) => i + 1), 10, 20, 30]
          : [...Array.from({ length: 9 }, (_, i) => i + 1), 10, 20, 30, 40, 50];
      for (const amount of amounts) {
        let result: number;
        if (subtract) {
          if (first <= amount) continue;
          if (level <= 3 && ones < amount) continue;
          if (level >= 4 && level <= 7 && ones >= amount && amount < 10) continue;
          result = first - amount;
        } else {
          result = first + amount;
          if (result > 100) continue;
          if (level <= 3 && amount < 10 && ones + amount >= 10) continue;
          if (level >= 4 && level <= 7 && amount < 10 && ones + amount < 10) continue;
        }
        for (const template of templates) {
          variants.push({ promptNumbers: [first, amount], prompt: template(first, amount, result), answer: String(result),
            workedSolution: first + (subtract ? ' − ' : ' + ') + amount + ' = ' + result + '. Use tens and ones to check the result.' });
        }
      }
    }
  }
  return variants;
}
function divisionCandidates(question: DraftQuestion): Variant[] {
  const tags = question.misconceptionTags ?? [];
  const shared = tags.some((tag) => /sharing/i.test(tag))
    || /share|shared|each child|each pupil|each person|how many on each/i.test(question.prompt);
  const grouped = tags.some((tag) => /grouping/i.test(tag))
    || /groups of|bags of|packs of|how many groups|how many bags|how many plates|put \d+ on each/i.test(question.prompt);
  const useSharing = shared && !grouped ? true : grouped && !shared ? false : shared;
  if (!shared && !grouped) throw new Error('Unsupported P1 division prompt template: ' + question.questionId);
  const variants: Variant[] = [];
  if (useSharing) {
    const templates = [
      (total: number, groups: number, each: number) => 'Share ' + total + ' counters equally among ' + groups + ' groups. How many counters go in each group?',
      (total: number, groups: number, each: number) => total + ' counters are shared equally among ' + groups + ' children. How many counters does each child get?',
      (total: number, groups: number, each: number) => 'There are ' + total + ' stickers for ' + groups + ' children. If shared equally, how many stickers does each child receive?',
      (total: number, groups: number, each: number) => 'Put ' + total + ' blocks equally into ' + groups + ' boxes. How many blocks are in each box?',
      (total: number, groups: number, each: number) => 'Divide ' + total + ' shells equally between ' + groups + ' bags. How many shells are in each bag?',
      (total: number, groups: number, each: number) => 'A teacher shares ' + total + ' pencils equally among ' + groups + ' tables. How many pencils does each table get?',
      (total: number, groups: number, each: number) => 'Place ' + total + ' beads equally on ' + groups + ' strings. How many beads are on each string?',
      (total: number, groups: number, each: number) => total + ' toy cars are split equally into ' + groups + ' parking bays. How many cars are in each bay?',
    ];
    for (let groups = 2; groups <= 5; groups += 1) {
      for (let each = 1; each <= 10; each += 1) {
        const total = groups * each;
        if (total > 20) continue;
        for (const template of templates) {
          variants.push({ promptNumbers: [total, groups], prompt: template(total, groups, each), answer: String(each),
            workedSolution: 'Share ' + total + ' objects equally among ' + groups + ' groups. Each group receives ' + each + ', because ' + groups + ' groups of ' + each + ' make ' + total + '.' });
        }
      }
    }
  } else {
    const templates = [
      (total: number, size: number, groups: number) => 'Make equal groups of ' + size + ' from ' + total + ' objects. How many groups can be made?',
      (total: number, size: number, groups: number) => 'There are ' + total + ' blocks. Put ' + size + ' blocks in each group. How many groups are there?',
      (total: number, size: number, groups: number) => 'Pack ' + total + ' stickers with ' + size + ' stickers in each pack. How many packs are filled?',
      (total: number, size: number, groups: number) => 'Arrange ' + total + ' counters into groups of ' + size + '. How many equal groups are made?',
      (total: number, size: number, groups: number) => 'A tray has ' + total + ' shells. Each group uses ' + size + ' shells. How many groups can be formed?',
      (total: number, size: number, groups: number) => 'Put ' + total + ' pencils into bundles of ' + size + '. How many bundles can be made?',
      (total: number, size: number, groups: number) => 'A class has ' + total + ' cards. Each set contains ' + size + ' cards. How many sets can the class make?',
      (total: number, size: number, groups: number) => total + ' toy cars are parked with ' + size + ' cars in each row. How many rows are needed?',
    ];
    for (let size = 2; size <= 5; size += 1) {
      for (let groups = 2; groups <= 10; groups += 1) {
        const total = size * groups;
        if (total > 20) continue;
        for (const template of templates) {
          variants.push({ promptNumbers: [total, size], prompt: template(total, size, groups), answer: String(groups),
            workedSolution: 'Make groups of ' + size + ' from the ' + total + ' objects. You can make ' + groups + ' groups, because ' + groups + ' groups of ' + size + ' make ' + total + '.' });
        }
      }
    }
  }
  return variants;
}
function mentalTwoDigitCandidates(question: DraftQuestion): Variant[] {
  const tags = question.misconceptionTags ?? [];
  const subtract = tags.some((tag) => /subtraction/i.test(tag))
    || /−|\bminus\b|take away|subtract|taken away|remain|left/i.test(question.prompt);
  const level = question.difficultyLevel;
  const variants: Variant[] = [];
  const templates = subtract
    ? [
      (a: number, b: number, result: number) => 'Mentally work out ' + a + ' − ' + b + '. What is the answer?',
      (a: number, b: number, result: number) => 'Use tens and ones to subtract ' + b + ' from ' + a + '. What is the result?',
      (a: number, b: number, result: number) => 'A number card shows ' + a + '. Take away ' + b + mentally. What number remains?',
      (a: number, b: number, result: number) => 'At the school fair, a count is ' + a + '. Take away ' + b + '. What is the new count?',
      (a: number, b: number, result: number) => 'After a break, calculate ' + a + ' − ' + b + ' mentally.',
      (a: number, b: number, result: number) => 'Break ' + a + ' into tens and ones, then subtract ' + b + '. What is the answer?',
    ]
    : [
      (a: number, b: number, result: number) => 'Mentally work out ' + a + ' + ' + b + '. What is the answer?',
      (a: number, b: number, result: number) => 'Use tens and ones to add ' + b + ' to ' + a + '. What is the result?',
      (a: number, b: number, result: number) => 'A number card shows ' + a + '. Add ' + b + ' mentally. What number do you reach?',
      (a: number, b: number, result: number) => 'At the school fair, a count is ' + a + '. Add ' + b + '. What is the new count?',
      (a: number, b: number, result: number) => 'After a break, calculate ' + a + ' + ' + b + ' mentally.',
      (a: number, b: number, result: number) => 'Break ' + a + ' into tens and ones, then add ' + b + '. What is the answer?',
    ];

  for (let first = 10; first <= 90; first += 1) {
    const maxSecond = level <= 3 ? 9 : level <= 7 ? 20 : 50;
    for (let second = 1; second <= maxSecond; second += 1) {
      let result: number;
      if (subtract) {
        if (second >= first) continue;
        if (level <= 3 && first % 10 < second) continue;
        if (level >= 4 && level <= 7 && first % 10 >= second && second < 10) continue;
        result = first - second;
      } else {
        result = first + second;
        if (result > 100) continue;
        if (level <= 3 && first % 10 + second >= 10) continue;
        if (level >= 4 && level <= 7 && first % 10 + second < 10 && second < 10) continue;
      }
      for (const template of templates) variants.push({ promptNumbers: [first, second], prompt: template(first, second, result), answer: String(result),
        workedSolution: first + (subtract ? ' − ' : ' + ') + second + ' = ' + result + '. Use tens and ones to check the result.' });
    }
  }
  return variants;
}
function moneyCandidates(question: DraftQuestion): Variant[] {
  const dollars = /\$|dollar|note/i.test(question.prompt);
  const singleCoin = !dollars && /(coin.*(?:marked|labelled)|denomination \d+ cents|read the denomination|recall the value of a coin)/i.test(question.prompt);
  const denominations = dollars ? [2, 5, 10, 50, 100] : [5, 10, 20, 50];
  const variants: Variant[] = [];

  if (singleCoin) {
    const templates = [
      (value: number) => 'A Singapore coin is marked ' + value + '¢. What is its value in cents?',
      (value: number) => 'Read the denomination ' + value + ' cents. Write its value in cents.',
      (value: number) => 'Recall the value of a coin marked ' + value + '¢.',
      (value: number) => 'At the school fair, a coin is labelled ' + value + '¢. What amount does it represent in cents?',
      (value: number) => 'A coin shows ' + value + '¢. How many cents is that?',
      (value: number) => 'The coin has a value of ' + value + ' cents. Write the amount in cents.',
      (value: number) => 'What is the denomination of a ' + value + '¢ coin, in cents?',
      (value: number) => 'A coin at the shop is worth ' + value + '¢. State its value in cents.',
    ];
    for (const value of denominations) {
      for (const template of templates) {
        variants.push({ promptNumbers: [value], prompt: template(value), answer: String(value),
          workedSolution: 'The coin is marked ' + value + ' cents, so its value is ' + value + ' cents.' });
      }
    }
    return variants;
  }

  const originalCount = (question.prompt.match(/\d+/g) ?? []).length;
  const counts = originalCount > 0 ? [originalCount] : [1, 2, 3, 4];
  const templates = dollars
    ? [
      (values: number[]) => 'A note wallet contains ' + values.map((v) => '$' + v).join(', ') + '. Find the total amount in dollars.',
      (values: number[]) => 'Count the dollar notes: ' + values.map((v) => '$' + v).join(', ') + '. What is the total in dollars?',
      (values: number[]) => 'These notes are worth ' + values.map((v) => '$' + v).join(', ') + '. How many dollars are there altogether?',
      (values: number[]) => 'Add the note values ' + values.map((v) => '$' + v).join(' + ') + '. What is the total amount in dollars?',
      (values: number[]) => 'At the school fair, these notes are collected: ' + values.map((v) => '$' + v).join(', ') + '. How many dollars are there altogether?',
      (values: number[]) => 'Recall the total value of these notes: ' + values.map((v) => '$' + v).join(', ') + '.',
      (values: number[]) => 'A wallet holds notes worth ' + values.map((v) => '$' + v).join(', ') + '. Find the combined value in dollars.',
      (values: number[]) => 'What is the total value of the notes ' + values.map((v) => '$' + v).join(', ') + ', measured in dollars?',
    ]
    : [
      (values: number[]) => 'A coin tray contains ' + values.map((v) => v + '¢').join(', ') + '. Find the total amount in cents.',
      (values: number[]) => 'Count the coins: ' + values.map((v) => v + '¢').join(', ') + '. What is the total in cents?',
      (values: number[]) => 'These coins are worth ' + values.map((v) => v + '¢').join(', ') + '. How many cents are there altogether?',
      (values: number[]) => 'Add the coin values ' + values.map((v) => v + '¢').join(' + ') + '. What is the total amount in cents?',
      (values: number[]) => 'At the school fair, the coins collected are ' + values.map((v) => v + '¢').join(', ') + '. How many cents are there altogether?',
      (values: number[]) => 'After a break, count this coin set: ' + values.map((v) => v + '¢').join(', ') + '. What is the total in cents?',
      (values: number[]) => 'A purse holds ' + values.map((v) => v + '¢').join(', ') + ' in coins. Find the combined value in cents.',
      (values: number[]) => 'What is the total value of the coins ' + values.map((v) => v + '¢').join(', ') + ', measured in cents?',
    ];

  function build(current: number[], count: number): void {
    if (current.length === count) {
      const total = current.reduce((sum, value) => sum + value, 0);
      const maximum = dollars ? 100 : 100;
      if (total > maximum) return;
      for (const template of templates) {
        variants.push({ promptNumbers: current, prompt: template(current), answer: String(total),
          workedSolution: dollars
            ? 'Add the note values: ' + current.map((v) => '$' + v).join(' + ') + ' = $' + total + '.'
            : 'Add the coin values: ' + current.map((v) => v + '¢').join(' + ') + ' = ' + total + ' cents.' });
      }
      return;
    }
    for (const value of denominations) build([...current, value], count);
  }
  for (const count of counts) build([], count);
  return variants;
}
function multiplicationCandidates(question: DraftQuestion): Variant[] {
  const variants: Variant[] = [];
  const max = question.difficultyLevel <= 3 ? 5 : question.difficultyLevel <= 7 ? 7 : 10;
  const templates = [
    (groups: number, each: number) => 'There are ' + groups + ' equal groups with ' + each + ' objects in each group. How many objects are there altogether?',
    (groups: number, each: number) => 'A model shows ' + groups + ' equal groups with ' + each + ' counters in every group. Find the total number of counters.',
    (groups: number, each: number) => 'Put ' + each + ' blocks in each of ' + groups + ' boxes. How many blocks are needed?',
    (groups: number, each: number) => 'A teacher makes ' + groups + ' rows of ' + each + ' chairs. How many chairs are there?',
    (groups: number, each: number) => 'There are ' + groups + ' bags with ' + each + ' marbles in each bag. How many marbles are there in all?',
    (groups: number, each: number) => 'A garden has ' + groups + ' rows with ' + each + ' flowers in each row. How many flowers are there?',
    (groups: number, each: number) => 'A shop packs ' + groups + ' packets with ' + each + ' stickers in each packet. How many stickers are packed?',
    (groups: number, each: number) => groups + ' children each hold ' + each + ' cards. How many cards are held altogether?',
    (groups: number, each: number) => 'A shelf has ' + groups + ' boxes. Each box contains ' + each + ' books. How many books are on the shelf?',
    (groups: number, each: number) => 'A classroom sets out ' + groups + ' trays with ' + each + ' pencils on each tray. How many pencils are there altogether?',
  ];
  for (let groups = 2; groups <= max; groups += 1) {
    for (let each = 1; each <= max; each += 1) {
      const total = groups * each;
      if (total > 20) continue;
      for (const template of templates) {
        variants.push({
          promptNumbers: [groups, each],
          prompt: template(groups, each),
          answer: String(total),
          workedSolution: 'Multiply the number of groups by the number in each group: ' + groups + ' × ' + each + ' = ' + total + '.',
        });
      }
    }
  }
  return variants;
}
function subtractionConceptCandidates(question: DraftQuestion): Variant[] {
  const limit = question.difficultyLevel <= 3 ? 10 : question.difficultyLevel <= 7 ? 15 : 20;
  const tags = question.misconceptionTags ?? [];
  const compare = tags.some((tag) => /compare/i.test(tag)) || /compare|which group|how many more|difference between|larger group/i.test(question.prompt);
  const numberLine = /number line|moves? back|count back|on space/i.test(question.prompt);
  const variants: Variant[] = [];

  if (compare) {
    const templates = [
      (a: number, b: number) => 'Group A has ' + a + ' items and Group B has ' + b + ' items. How many more does the larger group have?',
      (a: number, b: number) => 'Compare two groups: one has ' + a + ' objects and the other has ' + b + '. What is the difference?',
      (a: number, b: number) => 'How many more are in a group of ' + a + ' than in a group of ' + b + '?',
      (a: number, b: number) => 'A has ' + a + ' objects and B has ' + b + ' objects. Find the difference in their amounts.',
      (a: number, b: number) => 'The larger collection has ' + Math.max(a, b) + ' items and the smaller has ' + Math.min(a, b) + '. How many more items are in the larger collection?',
    ];
    for (let a = 0; a <= limit; a += 1) {
      for (let b = 0; b <= limit; b += 1) {
        if (a === b) continue;
        const difference = Math.abs(a - b);
        for (const template of templates) variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: String(difference),
          workedSolution: 'The difference between ' + a + ' and ' + b + ' is ' + difference + '.' });
      }
    }
    return variants;
  }

  if (numberLine) {
    const templates = [
      (start: number, move: number) => 'Start at ' + start + ' on a number line and count back ' + move + ' steps. Where do you land?',
      (start: number, move: number) => 'A token is on space ' + start + ' and moves back ' + move + ' spaces. Which space does it reach?',
      (start: number, move: number) => 'Begin at ' + start + '. Move back ' + move + ' one-step jumps. What is the endpoint?',
      (start: number, move: number) => 'What number do you reach when you count backwards ' + move + ' from ' + start + '?',
      (start: number, move: number) => 'A number line begins at ' + start + '. Move back ' + move + ' steps. What is the final number?',
    ];
    for (let start = 1; start <= limit; start += 1) {
      for (let move = 0; move < start; move += 1) {
        const result = start - move;
        for (const template of templates) variants.push({ promptNumbers: [start, move], prompt: template(start, move), answer: String(result),
          workedSolution: 'Start at ' + start + ' and count back ' + move + ' steps. You land on ' + result + '.' });
      }
    }
    return variants;
  }

  const templates = [
    (total: number, taken: number) => 'There are ' + total + ' objects. ' + taken + ' are taken away. How many remain?',
    (total: number, taken: number) => 'A tray holds ' + total + ' counters. Remove ' + taken + ' counters. How many are left?',
    (total: number, taken: number) => 'Start with ' + total + ' items and take away ' + taken + '. What is the result?',
    (total: number, taken: number) => 'Find the difference when ' + taken + ' is taken away from ' + total + '.',
    (total: number, taken: number) => 'Complete the subtraction: ' + total + ' − ' + taken + ' = __.',
  ];
  for (let total = 1; total <= limit; total += 1) {
    for (let taken = 0; taken <= total; taken += 1) {
      const result = total - taken;
      for (const template of templates) variants.push({ promptNumbers: [total, taken], prompt: template(total, taken), answer: String(result),
        workedSolution: total + ' − ' + taken + ' = ' + result + '. The result is ' + result + '.' });
    }
  }
  return variants;
}
function subtractionWithin20Candidates(_question: DraftQuestion): Variant[] {
  const variants: Variant[] = [];
  const templates = [
    (total: number, remain: number, moved: number) => 'Find the missing number: ' + total + ' − __ = ' + remain + '.',
    (total: number, remain: number, moved: number) => 'There are ' + total + ' counters. ' + remain + ' counters remain after some are taken away. How many were removed?',
    (total: number, remain: number, moved: number) => 'What number must be added to ' + remain + ' to make ' + total + '?',
    (total: number, remain: number, moved: number) => 'Count up from ' + remain + ' to ' + total + '. How many steps are needed?',
    (total: number, remain: number, moved: number) => 'A number line starts at ' + total + '. The endpoint is ' + remain + '. How many steps were moved back?',
    (total: number, remain: number, moved: number) => 'Complete the related addition sentence: __ + ' + remain + ' = ' + total + '.',
    (total: number, remain: number, moved: number) => 'A basket has ' + total + ' apples. ' + remain + ' apples are left. How many apples were taken?',
  ];
  for (let total = 2; total <= 20; total += 1) {
    for (let remain = 0; remain < total; remain += 1) {
      const moved = total - remain;
      for (const template of templates) {
        variants.push({
          promptNumbers: [total, remain],
          prompt: template(total, remain, moved),
          answer: String(moved),
          workedSolution: 'The missing number is ' + moved + ', because ' + total + ' − ' + moved + ' = ' + remain + '.',
        });
      }
    }
  }
  return variants;
}
function candidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptCandidates(question);
    case 'sg-math-p1-add-within20': return addWithin20Candidates(question);
    case 'sg-math-p1-addsub-100': return addSub100Candidates(question);
    case 'sg-math-p1-div-share': return divisionCandidates(question);
    case 'sg-math-p1-mental-2digit': return mentalTwoDigitCandidates(question);
    case 'sg-math-p1-money': return moneyCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptCandidates(question);
    case 'sg-math-p1-sub-within20': return subtractionWithin20Candidates(question);
    default: throw new Error('No deterministic P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
function equationOptions(first: number, second: number): Array<{ id: string; label: string }> {
  const total = first + second;
  return [
    { id: 'a', label: first + ' + ' + second + ' = ' + total },
    { id: 'b', label: first + ' + ' + (second + 1) + ' = ' + (total + 1) },
    { id: 'c', label: (first + 1) + ' + ' + (second + 1) + ' = ' + (total + 2) },
  ];
}
function multiplicationOptions(groups: number, each: number): Array<{ id: string; label: string }> {
  const total = groups * each;
  return [
    { id: 'a', label: groups + ' × ' + each + ' = ' + total },
    { id: 'b', label: groups + ' × ' + (each + 1) + ' = ' + (groups * (each + 1)) },
    { id: 'c', label: (groups + 1) + ' × ' + each + ' = ' + ((groups + 1) * each) },
  ];
}
function addConceptChoiceCandidates(question: DraftQuestion): Variant[] {
  const limit = question.difficultyLevel <= 3 ? 5 : question.difficultyLevel <= 7 ? 10 : 20;
  const variants: Variant[] = [];
  const templates = [
    (a: number, b: number) => 'There are ' + a + ' objects in one group and ' + b + ' in another. Which equation represents joining the groups?',
    (a: number, b: number) => 'A diagram shows ' + a + ' objects in Group A and ' + b + ' in Group B. Select the equation for their combined count.',
    (a: number, b: number) => 'Two collections contain ' + a + ' and ' + b + ' items. Which number sentence finds the total?',
    (a: number, b: number) => 'Which addition sentence shows ' + a + ' items joined with ' + b + ' items?',
  ];
  for (let a = 0; a <= limit; a += 1) {
    for (let b = 0; b <= limit - a; b += 1) {
      if (a + b === 0) continue;
      for (const template of templates) {
        const total = a + b;
        variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: 'a',
          options: equationOptions(a, b),
          workedSolution: 'The two groups contain ' + a + ' and ' + b + '. The matching addition sentence is ' + a + ' + ' + b + ' = ' + total + '.' });
      }
    }
  }
  return variants;
}
function divisionChoiceCandidates(question: DraftQuestion): Variant[] {
  const variants: Variant[] = [];
  const templates = [
    (g: number, n: number, t: number) => 'There are ' + g + ' equal groups with ' + n + ' in each group. Which multiplication sentence checks the total of ' + t + '?',
    (g: number, n: number, t: number) => 'Which multiplication sentence checks that ' + t + ' objects can be shared equally among ' + g + ' groups with ' + n + ' in each?',
    (g: number, n: number, t: number) => 'A class packs ' + t + ' items into ' + g + ' bags with ' + n + ' in each. Which equation checks the packing?',
    (g: number, n: number, t: number) => 'Recall the equal-group check: ' + g + ' groups of ' + n + ' make ' + t + '. Choose the matching multiplication sentence.',
  ];
  for (let groups = 2; groups <= 5; groups += 1) {
    for (let each = 1; each <= 10; each += 1) {
      const total = groups * each;
      if (total > 20) continue;
      for (const template of templates) {
        variants.push({ promptNumbers: [groups, each], prompt: template(groups, each, total), answer: 'a',
          options: multiplicationOptions(groups, each),
          workedSolution: groups + ' groups with ' + each + ' in each make ' + total + ': ' + groups + ' × ' + each + ' = ' + total + '.' });
      }
    }
  }
  return variants;
}
function multiplicationChoiceCandidates(question: DraftQuestion): Variant[] {
  const variants: Variant[] = [];
  const templates = [
    (g: number, n: number, t: number) => 'The repeated addition is ' + Array.from({ length: g }, () => String(n)).join(' + ') + '. Which multiplication sentence represents the same groups?',
    (g: number, n: number, t: number) => 'Which multiplication sentence matches ' + g + ' groups with ' + n + ' in each group?',
    (g: number, n: number, t: number) => 'At the school fair, ' + g + ' baskets each hold ' + n + ' shells. Which multiplication sentence represents the total?',
    (g: number, n: number, t: number) => 'Recall the multiplication sentence for ' + g + ' groups of ' + n + '. Choose the matching equation.',
  ];
  const max = question.difficultyLevel <= 3 ? 5 : question.difficultyLevel <= 7 ? 7 : 10;
  for (let groups = 2; groups <= max; groups += 1) {
    for (let each = 1; each <= max; each += 1) {
      const total = groups * each;
      if (total > 20) continue;
      for (const template of templates) {
        variants.push({ promptNumbers: [groups, each], prompt: template(groups, each, total), answer: 'a',
          options: multiplicationOptions(groups, each),
          workedSolution: groups + ' groups of ' + each + ' make ' + total + '. The matching multiplication sentence is ' + groups + ' × ' + each + ' = ' + total + '.' });
      }
    }
  }
  return variants;
}
function subtractionConceptChoiceCandidates(question: DraftQuestion): Variant[] {
  const limit = question.difficultyLevel <= 3 ? 5 : question.difficultyLevel <= 7 ? 10 : 20;
  const variants: Variant[] = [];
  const templates = [
    (a: number, b: number) => 'Compare two groups: Group A has ' + a + ' items and Group B has ' + b + ' items. Which statement is true?',
    (a: number, b: number) => 'Group A contains ' + a + ' objects and Group B contains ' + b + ' objects. Select the correct comparison.',
    (a: number, b: number) => 'Team A collects ' + a + ' items and Team B collects ' + b + ' items. Which team has more, or do they have the same number?',
    (a: number, b: number) => 'Which statement describes the quantities: Group A has ' + a + ' and Group B has ' + b + '?',
  ];
  for (let a = 0; a <= limit; a += 1) {
    for (let b = 0; b <= limit; b += 1) {
      const correct = a > b ? 'Group A has more.' : b > a ? 'Group B has more.' : 'Both groups have the same number.';
      const options = a > b
        ? [{ id: 'a', label: correct }, { id: 'b', label: 'Group B has more.' }, { id: 'c', label: 'Both groups have the same number.' }]
        : b > a
          ? [{ id: 'a', label: correct }, { id: 'b', label: 'Group A has more.' }, { id: 'c', label: 'Both groups have the same number.' }]
          : [{ id: 'a', label: correct }, { id: 'b', label: 'Group A has more.' }, { id: 'c', label: 'Group B has more.' }];
      for (const template of templates) {
        variants.push({ promptNumbers: [a, b], prompt: template(a, b), answer: 'a', options,
          workedSolution: 'Group A has ' + a + ' and Group B has ' + b + '. ' + correct });
      }
    }
  }
  return variants;
}
function makeMoneyCombinations(denominations: number[], total: number): number[][] {
  const combinations: number[][] = [];
  function build(start: number, current: number[], remaining: number): void {
    if (remaining === 0) {
      combinations.push(current);
      return;
    }
    if (current.length >= 6) return;
    for (let i = start; i < denominations.length; i += 1) {
      const value = denominations[i];
      if (value > remaining) continue;
      build(i, [...current, value], remaining - value);
    }
  }
  build(0, [], total);
  return combinations;
}
function moneyChoiceCandidates(question: DraftQuestion): Variant[] {
  const dollars = /\$|dollar|note/i.test(question.prompt);
  const unit = dollars ? 'dollars' : 'cents';
  const denominations = dollars ? [1, 2, 5, 10, 50, 100] : [5, 10, 20, 50];
  const variants: Variant[] = [];
  const templates = dollars
    ? [
      (n: number) => 'Which set of notes has a total value of $' + n + '?',
      (n: number) => 'At the school fair, which notes make $' + n + '?',
      (n: number) => 'Choose the notes that add up to $' + n + '.',
      (n: number) => 'Which combination of dollar notes is worth $' + n + ' altogether?',
      (n: number) => 'Select the set of notes whose values total $' + n + '.',
      (n: number) => 'A wallet contains notes. Which set is worth $' + n + '?',
      (n: number) => 'Find the note combination that totals $' + n + '.',
      (n: number) => 'Which group of notes gives exactly 
    ]
    : [
      (n: number) => 'Which set of coins has a total value of ' + n + ' cents?',
      (n: number) => 'At the school fair, which coin set makes ' + n + ' cents?',
      (n: number) => 'Choose the coins that add up to ' + n + ' cents.',
      (n: number) => 'Which combination of coins is worth ' + n + ' cents altogether?',
      (n: number) => 'Select the set of coins whose values total ' + n + ' cents.',
      (n: number) => 'A coin purse contains coins. Which set is worth ' + n + ' cents?',
      (n: number) => 'Find the coin combination that totals ' + n + ' cents.',
      (n: number) => 'Which group of coins gives exactly ' + n + ' cents?',
      (n: number) => 'Find a set of coins worth exactly ' + n + ' cents.',
      (n: number) => 'A shopkeeper counts coins with a total of ' + n + ' cents. Which set matches?',
      (n: number) => 'Choose the coin values that combine to make ' + n + ' cents.',
      (n: number) => 'Which collection of coins is equal to ' + n + ' cents?',
    ];
  const format = (values: number[]) => dollars
    ? values.map((value) => '$' + value).join(' + ')
    : values.map((value) => value + '¢').join(' + ');
  for (let target = 5; target <= 100; target += 5) {
    const correctSets = makeMoneyCombinations(denominations, target);
    if (correctSets.length === 0) continue;
    const lower = target > 5 ? target - 5 : target + 10;
    const upper = target < 100 ? target + 5 : target - 10;
    const wrongOneSets = makeMoneyCombinations(denominations, lower);
    const wrongTwoSets = makeMoneyCombinations(denominations, upper);
    if (!wrongOneSets.length || !wrongTwoSets.length) continue;
    const seed = hashString(question.questionId + ':' + target);
    const correct = correctSets[seed % correctSets.length];
    const wrongOne = wrongOneSets[(seed + 1) % wrongOneSets.length];
    const wrongTwo = wrongTwoSets[(seed + 2) % wrongTwoSets.length];
    const options = [
      { id: 'a', label: format(correct) },
      { id: 'b', label: format(wrongOne) },
      { id: 'c', label: format(wrongTwo) },
    ];
    const solution = 'The values in the correct set add to ' + target + ' ' + unit + ': ' + format(correct) + '.';
    for (const template of templates) {
      variants.push({ promptNumbers: [target], prompt: template(target), answer: 'a', options, workedSolution: solution });
    }
  }
  return variants;
}
function choiceCandidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptChoiceCandidates(question);
    case 'sg-math-p1-div-share': return divisionChoiceCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationChoiceCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptChoiceCandidates(question);
    case 'sg-math-p1-money': return moneyChoiceCandidates(question);
    default: throw new Error('No deterministic single-choice P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
export function createP1DuplicateVariant(
  question: DraftQuestion,
  usedNormalizedPrompts: ReadonlySet<string>,
): { prompt: string; answer: string; workedSolution: string; options?: Array<{ id: string; label: string }> } {
  if (!question.evaluator || question.evaluator.canonicalAnswer !== question.answer) {
    throw new Error('P1 answer/evaluator mismatch before repair: ' + question.questionId);
  }
  let candidates: Variant[];
  if (question.format === 'numeric_input') {
    if ((question.options?.length ?? 0) !== 0) {
      throw new Error('Numeric-input P1 records must not contain options: ' + question.questionId);
    }
    candidates = candidatesFor(question);
  } else if (question.format === 'single_choice') {
    if ((question.options?.length ?? 0) < 2 || question.evaluator.type !== 'exact_choice') {
      throw new Error('Single-choice P1 records require exact-choice evaluation and options: ' + question.questionId);
    }
    candidates = choiceCandidatesFor(question);
  } else {
    throw new Error('Unsupported P1 duplicate question format: ' + question.questionId + ' (' + question.format + ')');
  }
  if (candidates.length === 0) throw new Error('No candidate variants generated for ' + question.questionId + '.');
  const start = hashString(question.questionId) % candidates.length;
  for (let offset = 0; offset < candidates.length; offset += 1) {
    const candidate = candidates[(start + offset) % candidates.length];
    if (question.format === 'numeric_input' && candidate.answer === question.answer) continue;
    const prompt = candidate.prompt ?? replacePromptNumbers(question.prompt, candidate.promptNumbers);
    const normalized = normalizeStudentFacingPrompt(prompt);
    if (!normalized || usedNormalizedPrompts.has(normalized)) continue;
    if (question.format === 'single_choice') {
      if (!candidate.options || candidate.options.length !== 3 || candidate.options[0].id !== 'a' || candidate.answer !== 'a') {
        throw new Error('Generated single-choice variant has an invalid option set: ' + question.questionId);
      }
      const labels = candidate.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) {
        throw new Error('Generated single-choice variant has duplicate options: ' + question.questionId);
      }
    }
    return { prompt, answer: candidate.answer, workedSolution: candidate.workedSolution, options: candidate.options };
  }
  throw new Error('Could not find a unique mathematically valid variant for ' + question.questionId + '.');
}
function auditFields(question: DraftQuestion) {
  return {
    questionId: question.questionId,
    normalizedPrompt: normalizeStudentFacingPrompt(question.prompt),
    prompt: question.prompt,
    canonicalAnswer: question.evaluator.canonicalAnswer,
    acceptedEquivalents: question.evaluator.acceptedEquivalentAnswers ?? [],
    options: question.options,
    hintLadder: question.hintLadder,
    workedSolution: question.workedSolution,
    difficulty: question.difficulty,
    purpose: question.purpose,
  };
}
function buildRepairPlan(files: string[]): {
  fileBatches: FileBatch[];
  auditRecords: Array<Record<string, unknown>>;
  summary: Record<string, number>;
} {
  const fileBatches: FileBatch[] = files.map((path) => ({
    path, batch: JSON.parse(readFileSync(path, 'utf8')) as DraftBatch, changed: false,
  }));
  const groups = new Map<string, Array<{ file: FileBatch; question: DraftQuestion }>>();
  const allQuestions: DraftQuestion[] = [];
  for (const file of fileBatches) {
    for (const question of file.batch.questions ?? []) {
      allQuestions.push(question);
      const normalized = normalizeStudentFacingPrompt(question.prompt);
      if (!normalized) continue;
      const group = groups.get(normalized) ?? [];
      group.push({ file, question });
      groups.set(normalized, group);
    }
  }
  const duplicateGroups = [...groups.entries()].filter(([, records]) => records.length > 1).sort(([a], [b]) => a.localeCompare(b));
  const used = new Set(groups.keys());
  const auditRecords: Array<Record<string, unknown>> = [];
  const byTopic = new Map<string, number>();
  for (const records of duplicateGroups.map(([, values]) => values)) {
    const first = records[0].question;
    for (const record of records) {
      if (record.question.microTopicId !== first.microTopicId) {
        throw new Error('Cross-topic duplicate stem cannot be repaired safely: ' + first.questionId + ' / ' + record.question.questionId);
      }
      if (record.question.answer !== first.answer || record.question.workedSolution !== first.workedSolution) {
        throw new Error('Duplicate group contains different answer/solution content; source reconciliation required: ' + record.question.questionId);
      }
    }
    for (const record of records.slice(1)) {
      const question = record.question;
      const before = auditFields(question);
      const variant = createP1DuplicateVariant(question, used);
      question.prompt = variant.prompt;
      question.answer = variant.answer;
      question.evaluator.canonicalAnswer = variant.answer;
      question.workedSolution = variant.workedSolution;
      if (variant.options) question.options = variant.options;
      used.add(normalizeStudentFacingPrompt(variant.prompt));
      record.file.changed = true;
      byTopic.set(question.microTopicId, (byTopic.get(question.microTopicId) ?? 0) + 1);
      auditRecords.push({
        sourceFile: relative(process.cwd(), record.file.path).replace(/\\/g, '/'),
        before,
        after: auditFields(question),
      });
    }
  }
  const finalPrompts = new Set<string>();
  for (const question of allQuestions) {
    const normalized = normalizeStudentFacingPrompt(question.prompt);
    if (!normalized || finalPrompts.has(normalized)) {
      throw new Error('P1 duplicate repair plan still has an empty or duplicate prompt at ' + question.questionId + '.');
    }
    finalPrompts.add(normalized);
    if (question.answer !== question.evaluator.canonicalAnswer) {
      throw new Error('P1 answer/evaluator mismatch after repair: ' + question.questionId);
    }
  }
  return {
    fileBatches, auditRecords,
    summary: {
      filesChecked: fileBatches.length,
      questionsChecked: allQuestions.length,
      uniquePromptsAfterRepair: finalPrompts.size,
      duplicateGroupsBeforeRepair: duplicateGroups.length,
      duplicateRecordsRepaired: auditRecords.length,
      filesChanged: fileBatches.filter((file) => file.changed).length,
      ...Object.fromEntries([...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}
function run(): void {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  if (!existsSync(ROOT)) throw new Error('Question draft directory not found: ' + ROOT);
  const files = collectJsonFiles(ROOT).filter((path) =>
    /^sg-math-p1-[^/]+\/level-\d+\.json$/.test(relative(ROOT, path).replace(/\\/g, '/')),
  );
  const plan = buildRepairPlan(files);
  if (plan.summary.duplicateRecordsRepaired !== 2787) {
    throw new Error('Expected 2,787 P1 duplicate records to repair; planned ' + plan.summary.duplicateRecordsRepaired + '.');
  }
  if (apply) {
    for (const file of plan.fileBatches) {
      if (file.changed) writeFileSync(file.path, JSON.stringify(file.batch, null, 2) + '\n', 'utf8');
    }
    mkdirSync(join(process.cwd(), 'content', 'reports'), { recursive: true });
    writeFileSync(AUDIT_PATH, JSON.stringify({
      schemaVersion: 'p1-duplicate-stem-repair-audit-v1',
      summary: plan.summary,
      records: plan.auditRecords,
      destructiveActionsPerformed: false,
    }, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({
    status: apply ? 'APPLIED' : 'DRY_RUN_OK',
    writesPerformed: apply,
    auditPath: apply ? relative(process.cwd(), AUDIT_PATH) : null,
    ...plan.summary,
    sampleRepairs: plan.auditRecords.slice(0, 8),
  }, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
 + n + '?',
      (n: number) => 'Find a set of notes worth exactly 
    ]
    : [
      (n: number) => 'Which set of coins has a total value of ' + n + ' cents?',
      (n: number) => 'At the school fair, which coin set makes ' + n + ' cents?',
      (n: number) => 'Choose the coins that add up to ' + n + ' cents.',
      (n: number) => 'Which combination of coins is worth ' + n + ' cents altogether?',
      (n: number) => 'Select the set of coins whose values total ' + n + ' cents.',
      (n: number) => 'A coin purse contains coins. Which set is worth ' + n + ' cents?',
      (n: number) => 'Find the coin combination that totals ' + n + ' cents.',
      (n: number) => 'Which group of coins gives exactly ' + n + ' cents?',
      (n: number) => 'Find a set of coins worth exactly ' + n + ' cents.',
      (n: number) => 'A shopkeeper counts coins with a total of ' + n + ' cents. Which set matches?',
      (n: number) => 'Choose the coin values that combine to make ' + n + ' cents.',
      (n: number) => 'Which collection of coins is equal to ' + n + ' cents?',
    ];
  const format = (values: number[]) => dollars
    ? values.map((value) => '$' + value).join(' + ')
    : values.map((value) => value + '¢').join(' + ');
  for (let target = 5; target <= 100; target += 5) {
    const correctSets = makeMoneyCombinations(denominations, target);
    if (correctSets.length === 0) continue;
    const lower = target > 5 ? target - 5 : target + 10;
    const upper = target < 100 ? target + 5 : target - 10;
    const wrongOneSets = makeMoneyCombinations(denominations, lower);
    const wrongTwoSets = makeMoneyCombinations(denominations, upper);
    if (!wrongOneSets.length || !wrongTwoSets.length) continue;
    const seed = hashString(question.questionId + ':' + target);
    const correct = correctSets[seed % correctSets.length];
    const wrongOne = wrongOneSets[(seed + 1) % wrongOneSets.length];
    const wrongTwo = wrongTwoSets[(seed + 2) % wrongTwoSets.length];
    const options = [
      { id: 'a', label: format(correct) },
      { id: 'b', label: format(wrongOne) },
      { id: 'c', label: format(wrongTwo) },
    ];
    const solution = 'The values in the correct set add to ' + target + ' ' + unit + ': ' + format(correct) + '.';
    for (const template of templates) {
      variants.push({ promptNumbers: [target], prompt: template(target), answer: 'a', options, workedSolution: solution });
    }
  }
  return variants;
}
function choiceCandidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptChoiceCandidates(question);
    case 'sg-math-p1-div-share': return divisionChoiceCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationChoiceCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptChoiceCandidates(question);
    case 'sg-math-p1-money': return moneyChoiceCandidates(question);
    default: throw new Error('No deterministic single-choice P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
export function createP1DuplicateVariant(
  question: DraftQuestion,
  usedNormalizedPrompts: ReadonlySet<string>,
): { prompt: string; answer: string; workedSolution: string; options?: Array<{ id: string; label: string }> } {
  if (!question.evaluator || question.evaluator.canonicalAnswer !== question.answer) {
    throw new Error('P1 answer/evaluator mismatch before repair: ' + question.questionId);
  }
  let candidates: Variant[];
  if (question.format === 'numeric_input') {
    if ((question.options?.length ?? 0) !== 0) {
      throw new Error('Numeric-input P1 records must not contain options: ' + question.questionId);
    }
    candidates = candidatesFor(question);
  } else if (question.format === 'single_choice') {
    if ((question.options?.length ?? 0) < 2 || question.evaluator.type !== 'exact_choice') {
      throw new Error('Single-choice P1 records require exact-choice evaluation and options: ' + question.questionId);
    }
    candidates = choiceCandidatesFor(question);
  } else {
    throw new Error('Unsupported P1 duplicate question format: ' + question.questionId + ' (' + question.format + ')');
  }
  if (candidates.length === 0) throw new Error('No candidate variants generated for ' + question.questionId + '.');
  const start = hashString(question.questionId) % candidates.length;
  for (let offset = 0; offset < candidates.length; offset += 1) {
    const candidate = candidates[(start + offset) % candidates.length];
    if (question.format === 'numeric_input' && candidate.answer === question.answer) continue;
    const prompt = candidate.prompt ?? replacePromptNumbers(question.prompt, candidate.promptNumbers);
    const normalized = normalizeStudentFacingPrompt(prompt);
    if (!normalized || usedNormalizedPrompts.has(normalized)) continue;
    if (question.format === 'single_choice') {
      if (!candidate.options || candidate.options.length !== 3 || candidate.options[0].id !== 'a' || candidate.answer !== 'a') {
        throw new Error('Generated single-choice variant has an invalid option set: ' + question.questionId);
      }
      const labels = candidate.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) {
        throw new Error('Generated single-choice variant has duplicate options: ' + question.questionId);
      }
    }
    return { prompt, answer: candidate.answer, workedSolution: candidate.workedSolution, options: candidate.options };
  }
  throw new Error('Could not find a unique mathematically valid variant for ' + question.questionId + '.');
}
function auditFields(question: DraftQuestion) {
  return {
    questionId: question.questionId,
    normalizedPrompt: normalizeStudentFacingPrompt(question.prompt),
    prompt: question.prompt,
    canonicalAnswer: question.evaluator.canonicalAnswer,
    acceptedEquivalents: question.evaluator.acceptedEquivalentAnswers ?? [],
    options: question.options,
    hintLadder: question.hintLadder,
    workedSolution: question.workedSolution,
    difficulty: question.difficulty,
    purpose: question.purpose,
  };
}
function buildRepairPlan(files: string[]): {
  fileBatches: FileBatch[];
  auditRecords: Array<Record<string, unknown>>;
  summary: Record<string, number>;
} {
  const fileBatches: FileBatch[] = files.map((path) => ({
    path, batch: JSON.parse(readFileSync(path, 'utf8')) as DraftBatch, changed: false,
  }));
  const groups = new Map<string, Array<{ file: FileBatch; question: DraftQuestion }>>();
  const allQuestions: DraftQuestion[] = [];
  for (const file of fileBatches) {
    for (const question of file.batch.questions ?? []) {
      allQuestions.push(question);
      const normalized = normalizeStudentFacingPrompt(question.prompt);
      if (!normalized) continue;
      const group = groups.get(normalized) ?? [];
      group.push({ file, question });
      groups.set(normalized, group);
    }
  }
  const duplicateGroups = [...groups.entries()].filter(([, records]) => records.length > 1).sort(([a], [b]) => a.localeCompare(b));
  const used = new Set(groups.keys());
  const auditRecords: Array<Record<string, unknown>> = [];
  const byTopic = new Map<string, number>();
  for (const records of duplicateGroups.map(([, values]) => values)) {
    const first = records[0].question;
    for (const record of records) {
      if (record.question.microTopicId !== first.microTopicId) {
        throw new Error('Cross-topic duplicate stem cannot be repaired safely: ' + first.questionId + ' / ' + record.question.questionId);
      }
      if (record.question.answer !== first.answer || record.question.workedSolution !== first.workedSolution) {
        throw new Error('Duplicate group contains different answer/solution content; source reconciliation required: ' + record.question.questionId);
      }
    }
    for (const record of records.slice(1)) {
      const question = record.question;
      const before = auditFields(question);
      const variant = createP1DuplicateVariant(question, used);
      question.prompt = variant.prompt;
      question.answer = variant.answer;
      question.evaluator.canonicalAnswer = variant.answer;
      question.workedSolution = variant.workedSolution;
      if (variant.options) question.options = variant.options;
      used.add(normalizeStudentFacingPrompt(variant.prompt));
      record.file.changed = true;
      byTopic.set(question.microTopicId, (byTopic.get(question.microTopicId) ?? 0) + 1);
      auditRecords.push({
        sourceFile: relative(process.cwd(), record.file.path).replace(/\\/g, '/'),
        before,
        after: auditFields(question),
      });
    }
  }
  const finalPrompts = new Set<string>();
  for (const question of allQuestions) {
    const normalized = normalizeStudentFacingPrompt(question.prompt);
    if (!normalized || finalPrompts.has(normalized)) {
      throw new Error('P1 duplicate repair plan still has an empty or duplicate prompt at ' + question.questionId + '.');
    }
    finalPrompts.add(normalized);
    if (question.answer !== question.evaluator.canonicalAnswer) {
      throw new Error('P1 answer/evaluator mismatch after repair: ' + question.questionId);
    }
  }
  return {
    fileBatches, auditRecords,
    summary: {
      filesChecked: fileBatches.length,
      questionsChecked: allQuestions.length,
      uniquePromptsAfterRepair: finalPrompts.size,
      duplicateGroupsBeforeRepair: duplicateGroups.length,
      duplicateRecordsRepaired: auditRecords.length,
      filesChanged: fileBatches.filter((file) => file.changed).length,
      ...Object.fromEntries([...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}
function run(): void {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  if (!existsSync(ROOT)) throw new Error('Question draft directory not found: ' + ROOT);
  const files = collectJsonFiles(ROOT).filter((path) =>
    /^sg-math-p1-[^/]+\/level-\d+\.json$/.test(relative(ROOT, path).replace(/\\/g, '/')),
  );
  const plan = buildRepairPlan(files);
  if (plan.summary.duplicateRecordsRepaired !== 2787) {
    throw new Error('Expected 2,787 P1 duplicate records to repair; planned ' + plan.summary.duplicateRecordsRepaired + '.');
  }
  if (apply) {
    for (const file of plan.fileBatches) {
      if (file.changed) writeFileSync(file.path, JSON.stringify(file.batch, null, 2) + '\n', 'utf8');
    }
    mkdirSync(join(process.cwd(), 'content', 'reports'), { recursive: true });
    writeFileSync(AUDIT_PATH, JSON.stringify({
      schemaVersion: 'p1-duplicate-stem-repair-audit-v1',
      summary: plan.summary,
      records: plan.auditRecords,
      destructiveActionsPerformed: false,
    }, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({
    status: apply ? 'APPLIED' : 'DRY_RUN_OK',
    writesPerformed: apply,
    auditPath: apply ? relative(process.cwd(), AUDIT_PATH) : null,
    ...plan.summary,
    sampleRepairs: plan.auditRecords.slice(0, 8),
  }, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
 + n + '.',
      (n: number) => 'A cashier counts notes with a total of 
    ]
    : [
      (n: number) => 'Which set of coins has a total value of ' + n + ' cents?',
      (n: number) => 'At the school fair, which coin set makes ' + n + ' cents?',
      (n: number) => 'Choose the coins that add up to ' + n + ' cents.',
      (n: number) => 'Which combination of coins is worth ' + n + ' cents altogether?',
      (n: number) => 'Select the set of coins whose values total ' + n + ' cents.',
      (n: number) => 'A coin purse contains coins. Which set is worth ' + n + ' cents?',
      (n: number) => 'Find the coin combination that totals ' + n + ' cents.',
      (n: number) => 'Which group of coins gives exactly ' + n + ' cents?',
      (n: number) => 'Find a set of coins worth exactly ' + n + ' cents.',
      (n: number) => 'A shopkeeper counts coins with a total of ' + n + ' cents. Which set matches?',
      (n: number) => 'Choose the coin values that combine to make ' + n + ' cents.',
      (n: number) => 'Which collection of coins is equal to ' + n + ' cents?',
    ];
  const format = (values: number[]) => dollars
    ? values.map((value) => '$' + value).join(' + ')
    : values.map((value) => value + '¢').join(' + ');
  for (let target = 5; target <= 100; target += 5) {
    const correctSets = makeMoneyCombinations(denominations, target);
    if (correctSets.length === 0) continue;
    const lower = target > 5 ? target - 5 : target + 10;
    const upper = target < 100 ? target + 5 : target - 10;
    const wrongOneSets = makeMoneyCombinations(denominations, lower);
    const wrongTwoSets = makeMoneyCombinations(denominations, upper);
    if (!wrongOneSets.length || !wrongTwoSets.length) continue;
    const seed = hashString(question.questionId + ':' + target);
    const correct = correctSets[seed % correctSets.length];
    const wrongOne = wrongOneSets[(seed + 1) % wrongOneSets.length];
    const wrongTwo = wrongTwoSets[(seed + 2) % wrongTwoSets.length];
    const options = [
      { id: 'a', label: format(correct) },
      { id: 'b', label: format(wrongOne) },
      { id: 'c', label: format(wrongTwo) },
    ];
    const solution = 'The values in the correct set add to ' + target + ' ' + unit + ': ' + format(correct) + '.';
    for (const template of templates) {
      variants.push({ promptNumbers: [target], prompt: template(target), answer: 'a', options, workedSolution: solution });
    }
  }
  return variants;
}
function choiceCandidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptChoiceCandidates(question);
    case 'sg-math-p1-div-share': return divisionChoiceCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationChoiceCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptChoiceCandidates(question);
    case 'sg-math-p1-money': return moneyChoiceCandidates(question);
    default: throw new Error('No deterministic single-choice P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
export function createP1DuplicateVariant(
  question: DraftQuestion,
  usedNormalizedPrompts: ReadonlySet<string>,
): { prompt: string; answer: string; workedSolution: string; options?: Array<{ id: string; label: string }> } {
  if (!question.evaluator || question.evaluator.canonicalAnswer !== question.answer) {
    throw new Error('P1 answer/evaluator mismatch before repair: ' + question.questionId);
  }
  let candidates: Variant[];
  if (question.format === 'numeric_input') {
    if ((question.options?.length ?? 0) !== 0) {
      throw new Error('Numeric-input P1 records must not contain options: ' + question.questionId);
    }
    candidates = candidatesFor(question);
  } else if (question.format === 'single_choice') {
    if ((question.options?.length ?? 0) < 2 || question.evaluator.type !== 'exact_choice') {
      throw new Error('Single-choice P1 records require exact-choice evaluation and options: ' + question.questionId);
    }
    candidates = choiceCandidatesFor(question);
  } else {
    throw new Error('Unsupported P1 duplicate question format: ' + question.questionId + ' (' + question.format + ')');
  }
  if (candidates.length === 0) throw new Error('No candidate variants generated for ' + question.questionId + '.');
  const start = hashString(question.questionId) % candidates.length;
  for (let offset = 0; offset < candidates.length; offset += 1) {
    const candidate = candidates[(start + offset) % candidates.length];
    if (question.format === 'numeric_input' && candidate.answer === question.answer) continue;
    const prompt = candidate.prompt ?? replacePromptNumbers(question.prompt, candidate.promptNumbers);
    const normalized = normalizeStudentFacingPrompt(prompt);
    if (!normalized || usedNormalizedPrompts.has(normalized)) continue;
    if (question.format === 'single_choice') {
      if (!candidate.options || candidate.options.length !== 3 || candidate.options[0].id !== 'a' || candidate.answer !== 'a') {
        throw new Error('Generated single-choice variant has an invalid option set: ' + question.questionId);
      }
      const labels = candidate.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) {
        throw new Error('Generated single-choice variant has duplicate options: ' + question.questionId);
      }
    }
    return { prompt, answer: candidate.answer, workedSolution: candidate.workedSolution, options: candidate.options };
  }
  throw new Error('Could not find a unique mathematically valid variant for ' + question.questionId + '.');
}
function auditFields(question: DraftQuestion) {
  return {
    questionId: question.questionId,
    normalizedPrompt: normalizeStudentFacingPrompt(question.prompt),
    prompt: question.prompt,
    canonicalAnswer: question.evaluator.canonicalAnswer,
    acceptedEquivalents: question.evaluator.acceptedEquivalentAnswers ?? [],
    options: question.options,
    hintLadder: question.hintLadder,
    workedSolution: question.workedSolution,
    difficulty: question.difficulty,
    purpose: question.purpose,
  };
}
function buildRepairPlan(files: string[]): {
  fileBatches: FileBatch[];
  auditRecords: Array<Record<string, unknown>>;
  summary: Record<string, number>;
} {
  const fileBatches: FileBatch[] = files.map((path) => ({
    path, batch: JSON.parse(readFileSync(path, 'utf8')) as DraftBatch, changed: false,
  }));
  const groups = new Map<string, Array<{ file: FileBatch; question: DraftQuestion }>>();
  const allQuestions: DraftQuestion[] = [];
  for (const file of fileBatches) {
    for (const question of file.batch.questions ?? []) {
      allQuestions.push(question);
      const normalized = normalizeStudentFacingPrompt(question.prompt);
      if (!normalized) continue;
      const group = groups.get(normalized) ?? [];
      group.push({ file, question });
      groups.set(normalized, group);
    }
  }
  const duplicateGroups = [...groups.entries()].filter(([, records]) => records.length > 1).sort(([a], [b]) => a.localeCompare(b));
  const used = new Set(groups.keys());
  const auditRecords: Array<Record<string, unknown>> = [];
  const byTopic = new Map<string, number>();
  for (const records of duplicateGroups.map(([, values]) => values)) {
    const first = records[0].question;
    for (const record of records) {
      if (record.question.microTopicId !== first.microTopicId) {
        throw new Error('Cross-topic duplicate stem cannot be repaired safely: ' + first.questionId + ' / ' + record.question.questionId);
      }
      if (record.question.answer !== first.answer || record.question.workedSolution !== first.workedSolution) {
        throw new Error('Duplicate group contains different answer/solution content; source reconciliation required: ' + record.question.questionId);
      }
    }
    for (const record of records.slice(1)) {
      const question = record.question;
      const before = auditFields(question);
      const variant = createP1DuplicateVariant(question, used);
      question.prompt = variant.prompt;
      question.answer = variant.answer;
      question.evaluator.canonicalAnswer = variant.answer;
      question.workedSolution = variant.workedSolution;
      if (variant.options) question.options = variant.options;
      used.add(normalizeStudentFacingPrompt(variant.prompt));
      record.file.changed = true;
      byTopic.set(question.microTopicId, (byTopic.get(question.microTopicId) ?? 0) + 1);
      auditRecords.push({
        sourceFile: relative(process.cwd(), record.file.path).replace(/\\/g, '/'),
        before,
        after: auditFields(question),
      });
    }
  }
  const finalPrompts = new Set<string>();
  for (const question of allQuestions) {
    const normalized = normalizeStudentFacingPrompt(question.prompt);
    if (!normalized || finalPrompts.has(normalized)) {
      throw new Error('P1 duplicate repair plan still has an empty or duplicate prompt at ' + question.questionId + '.');
    }
    finalPrompts.add(normalized);
    if (question.answer !== question.evaluator.canonicalAnswer) {
      throw new Error('P1 answer/evaluator mismatch after repair: ' + question.questionId);
    }
  }
  return {
    fileBatches, auditRecords,
    summary: {
      filesChecked: fileBatches.length,
      questionsChecked: allQuestions.length,
      uniquePromptsAfterRepair: finalPrompts.size,
      duplicateGroupsBeforeRepair: duplicateGroups.length,
      duplicateRecordsRepaired: auditRecords.length,
      filesChanged: fileBatches.filter((file) => file.changed).length,
      ...Object.fromEntries([...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}
function run(): void {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  if (!existsSync(ROOT)) throw new Error('Question draft directory not found: ' + ROOT);
  const files = collectJsonFiles(ROOT).filter((path) =>
    /^sg-math-p1-[^/]+\/level-\d+\.json$/.test(relative(ROOT, path).replace(/\\/g, '/')),
  );
  const plan = buildRepairPlan(files);
  if (plan.summary.duplicateRecordsRepaired !== 2787) {
    throw new Error('Expected 2,787 P1 duplicate records to repair; planned ' + plan.summary.duplicateRecordsRepaired + '.');
  }
  if (apply) {
    for (const file of plan.fileBatches) {
      if (file.changed) writeFileSync(file.path, JSON.stringify(file.batch, null, 2) + '\n', 'utf8');
    }
    mkdirSync(join(process.cwd(), 'content', 'reports'), { recursive: true });
    writeFileSync(AUDIT_PATH, JSON.stringify({
      schemaVersion: 'p1-duplicate-stem-repair-audit-v1',
      summary: plan.summary,
      records: plan.auditRecords,
      destructiveActionsPerformed: false,
    }, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({
    status: apply ? 'APPLIED' : 'DRY_RUN_OK',
    writesPerformed: apply,
    auditPath: apply ? relative(process.cwd(), AUDIT_PATH) : null,
    ...plan.summary,
    sampleRepairs: plan.auditRecords.slice(0, 8),
  }, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
 + n + '. Which set matches?',
      (n: number) => 'Choose the note values that combine to make 
    ]
    : [
      (n: number) => 'Which set of coins has a total value of ' + n + ' cents?',
      (n: number) => 'At the school fair, which coin set makes ' + n + ' cents?',
      (n: number) => 'Choose the coins that add up to ' + n + ' cents.',
      (n: number) => 'Which combination of coins is worth ' + n + ' cents altogether?',
      (n: number) => 'Select the set of coins whose values total ' + n + ' cents.',
      (n: number) => 'A coin purse contains coins. Which set is worth ' + n + ' cents?',
      (n: number) => 'Find the coin combination that totals ' + n + ' cents.',
      (n: number) => 'Which group of coins gives exactly ' + n + ' cents?',
      (n: number) => 'Find a set of coins worth exactly ' + n + ' cents.',
      (n: number) => 'A shopkeeper counts coins with a total of ' + n + ' cents. Which set matches?',
      (n: number) => 'Choose the coin values that combine to make ' + n + ' cents.',
      (n: number) => 'Which collection of coins is equal to ' + n + ' cents?',
    ];
  const format = (values: number[]) => dollars
    ? values.map((value) => '$' + value).join(' + ')
    : values.map((value) => value + '¢').join(' + ');
  for (let target = 5; target <= 100; target += 5) {
    const correctSets = makeMoneyCombinations(denominations, target);
    if (correctSets.length === 0) continue;
    const lower = target > 5 ? target - 5 : target + 10;
    const upper = target < 100 ? target + 5 : target - 10;
    const wrongOneSets = makeMoneyCombinations(denominations, lower);
    const wrongTwoSets = makeMoneyCombinations(denominations, upper);
    if (!wrongOneSets.length || !wrongTwoSets.length) continue;
    const seed = hashString(question.questionId + ':' + target);
    const correct = correctSets[seed % correctSets.length];
    const wrongOne = wrongOneSets[(seed + 1) % wrongOneSets.length];
    const wrongTwo = wrongTwoSets[(seed + 2) % wrongTwoSets.length];
    const options = [
      { id: 'a', label: format(correct) },
      { id: 'b', label: format(wrongOne) },
      { id: 'c', label: format(wrongTwo) },
    ];
    const solution = 'The values in the correct set add to ' + target + ' ' + unit + ': ' + format(correct) + '.';
    for (const template of templates) {
      variants.push({ promptNumbers: [target], prompt: template(target), answer: 'a', options, workedSolution: solution });
    }
  }
  return variants;
}
function choiceCandidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptChoiceCandidates(question);
    case 'sg-math-p1-div-share': return divisionChoiceCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationChoiceCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptChoiceCandidates(question);
    case 'sg-math-p1-money': return moneyChoiceCandidates(question);
    default: throw new Error('No deterministic single-choice P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
export function createP1DuplicateVariant(
  question: DraftQuestion,
  usedNormalizedPrompts: ReadonlySet<string>,
): { prompt: string; answer: string; workedSolution: string; options?: Array<{ id: string; label: string }> } {
  if (!question.evaluator || question.evaluator.canonicalAnswer !== question.answer) {
    throw new Error('P1 answer/evaluator mismatch before repair: ' + question.questionId);
  }
  let candidates: Variant[];
  if (question.format === 'numeric_input') {
    if ((question.options?.length ?? 0) !== 0) {
      throw new Error('Numeric-input P1 records must not contain options: ' + question.questionId);
    }
    candidates = candidatesFor(question);
  } else if (question.format === 'single_choice') {
    if ((question.options?.length ?? 0) < 2 || question.evaluator.type !== 'exact_choice') {
      throw new Error('Single-choice P1 records require exact-choice evaluation and options: ' + question.questionId);
    }
    candidates = choiceCandidatesFor(question);
  } else {
    throw new Error('Unsupported P1 duplicate question format: ' + question.questionId + ' (' + question.format + ')');
  }
  if (candidates.length === 0) throw new Error('No candidate variants generated for ' + question.questionId + '.');
  const start = hashString(question.questionId) % candidates.length;
  for (let offset = 0; offset < candidates.length; offset += 1) {
    const candidate = candidates[(start + offset) % candidates.length];
    if (question.format === 'numeric_input' && candidate.answer === question.answer) continue;
    const prompt = candidate.prompt ?? replacePromptNumbers(question.prompt, candidate.promptNumbers);
    const normalized = normalizeStudentFacingPrompt(prompt);
    if (!normalized || usedNormalizedPrompts.has(normalized)) continue;
    if (question.format === 'single_choice') {
      if (!candidate.options || candidate.options.length !== 3 || candidate.options[0].id !== 'a' || candidate.answer !== 'a') {
        throw new Error('Generated single-choice variant has an invalid option set: ' + question.questionId);
      }
      const labels = candidate.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) {
        throw new Error('Generated single-choice variant has duplicate options: ' + question.questionId);
      }
    }
    return { prompt, answer: candidate.answer, workedSolution: candidate.workedSolution, options: candidate.options };
  }
  throw new Error('Could not find a unique mathematically valid variant for ' + question.questionId + '.');
}
function auditFields(question: DraftQuestion) {
  return {
    questionId: question.questionId,
    normalizedPrompt: normalizeStudentFacingPrompt(question.prompt),
    prompt: question.prompt,
    canonicalAnswer: question.evaluator.canonicalAnswer,
    acceptedEquivalents: question.evaluator.acceptedEquivalentAnswers ?? [],
    options: question.options,
    hintLadder: question.hintLadder,
    workedSolution: question.workedSolution,
    difficulty: question.difficulty,
    purpose: question.purpose,
  };
}
function buildRepairPlan(files: string[]): {
  fileBatches: FileBatch[];
  auditRecords: Array<Record<string, unknown>>;
  summary: Record<string, number>;
} {
  const fileBatches: FileBatch[] = files.map((path) => ({
    path, batch: JSON.parse(readFileSync(path, 'utf8')) as DraftBatch, changed: false,
  }));
  const groups = new Map<string, Array<{ file: FileBatch; question: DraftQuestion }>>();
  const allQuestions: DraftQuestion[] = [];
  for (const file of fileBatches) {
    for (const question of file.batch.questions ?? []) {
      allQuestions.push(question);
      const normalized = normalizeStudentFacingPrompt(question.prompt);
      if (!normalized) continue;
      const group = groups.get(normalized) ?? [];
      group.push({ file, question });
      groups.set(normalized, group);
    }
  }
  const duplicateGroups = [...groups.entries()].filter(([, records]) => records.length > 1).sort(([a], [b]) => a.localeCompare(b));
  const used = new Set(groups.keys());
  const auditRecords: Array<Record<string, unknown>> = [];
  const byTopic = new Map<string, number>();
  for (const records of duplicateGroups.map(([, values]) => values)) {
    const first = records[0].question;
    for (const record of records) {
      if (record.question.microTopicId !== first.microTopicId) {
        throw new Error('Cross-topic duplicate stem cannot be repaired safely: ' + first.questionId + ' / ' + record.question.questionId);
      }
      if (record.question.answer !== first.answer || record.question.workedSolution !== first.workedSolution) {
        throw new Error('Duplicate group contains different answer/solution content; source reconciliation required: ' + record.question.questionId);
      }
    }
    for (const record of records.slice(1)) {
      const question = record.question;
      const before = auditFields(question);
      const variant = createP1DuplicateVariant(question, used);
      question.prompt = variant.prompt;
      question.answer = variant.answer;
      question.evaluator.canonicalAnswer = variant.answer;
      question.workedSolution = variant.workedSolution;
      if (variant.options) question.options = variant.options;
      used.add(normalizeStudentFacingPrompt(variant.prompt));
      record.file.changed = true;
      byTopic.set(question.microTopicId, (byTopic.get(question.microTopicId) ?? 0) + 1);
      auditRecords.push({
        sourceFile: relative(process.cwd(), record.file.path).replace(/\\/g, '/'),
        before,
        after: auditFields(question),
      });
    }
  }
  const finalPrompts = new Set<string>();
  for (const question of allQuestions) {
    const normalized = normalizeStudentFacingPrompt(question.prompt);
    if (!normalized || finalPrompts.has(normalized)) {
      throw new Error('P1 duplicate repair plan still has an empty or duplicate prompt at ' + question.questionId + '.');
    }
    finalPrompts.add(normalized);
    if (question.answer !== question.evaluator.canonicalAnswer) {
      throw new Error('P1 answer/evaluator mismatch after repair: ' + question.questionId);
    }
  }
  return {
    fileBatches, auditRecords,
    summary: {
      filesChecked: fileBatches.length,
      questionsChecked: allQuestions.length,
      uniquePromptsAfterRepair: finalPrompts.size,
      duplicateGroupsBeforeRepair: duplicateGroups.length,
      duplicateRecordsRepaired: auditRecords.length,
      filesChanged: fileBatches.filter((file) => file.changed).length,
      ...Object.fromEntries([...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}
function run(): void {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  if (!existsSync(ROOT)) throw new Error('Question draft directory not found: ' + ROOT);
  const files = collectJsonFiles(ROOT).filter((path) =>
    /^sg-math-p1-[^/]+\/level-\d+\.json$/.test(relative(ROOT, path).replace(/\\/g, '/')),
  );
  const plan = buildRepairPlan(files);
  if (plan.summary.duplicateRecordsRepaired !== 2787) {
    throw new Error('Expected 2,787 P1 duplicate records to repair; planned ' + plan.summary.duplicateRecordsRepaired + '.');
  }
  if (apply) {
    for (const file of plan.fileBatches) {
      if (file.changed) writeFileSync(file.path, JSON.stringify(file.batch, null, 2) + '\n', 'utf8');
    }
    mkdirSync(join(process.cwd(), 'content', 'reports'), { recursive: true });
    writeFileSync(AUDIT_PATH, JSON.stringify({
      schemaVersion: 'p1-duplicate-stem-repair-audit-v1',
      summary: plan.summary,
      records: plan.auditRecords,
      destructiveActionsPerformed: false,
    }, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({
    status: apply ? 'APPLIED' : 'DRY_RUN_OK',
    writesPerformed: apply,
    auditPath: apply ? relative(process.cwd(), AUDIT_PATH) : null,
    ...plan.summary,
    sampleRepairs: plan.auditRecords.slice(0, 8),
  }, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
 + n + '.',
      (n: number) => 'Which collection of notes is equal to 
    ]
    : [
      (n: number) => 'Which set of coins has a total value of ' + n + ' cents?',
      (n: number) => 'At the school fair, which coin set makes ' + n + ' cents?',
      (n: number) => 'Choose the coins that add up to ' + n + ' cents.',
      (n: number) => 'Which combination of coins is worth ' + n + ' cents altogether?',
      (n: number) => 'Select the set of coins whose values total ' + n + ' cents.',
      (n: number) => 'A coin purse contains coins. Which set is worth ' + n + ' cents?',
      (n: number) => 'Find the coin combination that totals ' + n + ' cents.',
      (n: number) => 'Which group of coins gives exactly ' + n + ' cents?',
      (n: number) => 'Find a set of coins worth exactly ' + n + ' cents.',
      (n: number) => 'A shopkeeper counts coins with a total of ' + n + ' cents. Which set matches?',
      (n: number) => 'Choose the coin values that combine to make ' + n + ' cents.',
      (n: number) => 'Which collection of coins is equal to ' + n + ' cents?',
    ];
  const format = (values: number[]) => dollars
    ? values.map((value) => '$' + value).join(' + ')
    : values.map((value) => value + '¢').join(' + ');
  for (let target = 5; target <= 100; target += 5) {
    const correctSets = makeMoneyCombinations(denominations, target);
    if (correctSets.length === 0) continue;
    const lower = target > 5 ? target - 5 : target + 10;
    const upper = target < 100 ? target + 5 : target - 10;
    const wrongOneSets = makeMoneyCombinations(denominations, lower);
    const wrongTwoSets = makeMoneyCombinations(denominations, upper);
    if (!wrongOneSets.length || !wrongTwoSets.length) continue;
    const seed = hashString(question.questionId + ':' + target);
    const correct = correctSets[seed % correctSets.length];
    const wrongOne = wrongOneSets[(seed + 1) % wrongOneSets.length];
    const wrongTwo = wrongTwoSets[(seed + 2) % wrongTwoSets.length];
    const options = [
      { id: 'a', label: format(correct) },
      { id: 'b', label: format(wrongOne) },
      { id: 'c', label: format(wrongTwo) },
    ];
    const solution = 'The values in the correct set add to ' + target + ' ' + unit + ': ' + format(correct) + '.';
    for (const template of templates) {
      variants.push({ promptNumbers: [target], prompt: template(target), answer: 'a', options, workedSolution: solution });
    }
  }
  return variants;
}
function choiceCandidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptChoiceCandidates(question);
    case 'sg-math-p1-div-share': return divisionChoiceCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationChoiceCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptChoiceCandidates(question);
    case 'sg-math-p1-money': return moneyChoiceCandidates(question);
    default: throw new Error('No deterministic single-choice P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
export function createP1DuplicateVariant(
  question: DraftQuestion,
  usedNormalizedPrompts: ReadonlySet<string>,
): { prompt: string; answer: string; workedSolution: string; options?: Array<{ id: string; label: string }> } {
  if (!question.evaluator || question.evaluator.canonicalAnswer !== question.answer) {
    throw new Error('P1 answer/evaluator mismatch before repair: ' + question.questionId);
  }
  let candidates: Variant[];
  if (question.format === 'numeric_input') {
    if ((question.options?.length ?? 0) !== 0) {
      throw new Error('Numeric-input P1 records must not contain options: ' + question.questionId);
    }
    candidates = candidatesFor(question);
  } else if (question.format === 'single_choice') {
    if ((question.options?.length ?? 0) < 2 || question.evaluator.type !== 'exact_choice') {
      throw new Error('Single-choice P1 records require exact-choice evaluation and options: ' + question.questionId);
    }
    candidates = choiceCandidatesFor(question);
  } else {
    throw new Error('Unsupported P1 duplicate question format: ' + question.questionId + ' (' + question.format + ')');
  }
  if (candidates.length === 0) throw new Error('No candidate variants generated for ' + question.questionId + '.');
  const start = hashString(question.questionId) % candidates.length;
  for (let offset = 0; offset < candidates.length; offset += 1) {
    const candidate = candidates[(start + offset) % candidates.length];
    if (question.format === 'numeric_input' && candidate.answer === question.answer) continue;
    const prompt = candidate.prompt ?? replacePromptNumbers(question.prompt, candidate.promptNumbers);
    const normalized = normalizeStudentFacingPrompt(prompt);
    if (!normalized || usedNormalizedPrompts.has(normalized)) continue;
    if (question.format === 'single_choice') {
      if (!candidate.options || candidate.options.length !== 3 || candidate.options[0].id !== 'a' || candidate.answer !== 'a') {
        throw new Error('Generated single-choice variant has an invalid option set: ' + question.questionId);
      }
      const labels = candidate.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) {
        throw new Error('Generated single-choice variant has duplicate options: ' + question.questionId);
      }
    }
    return { prompt, answer: candidate.answer, workedSolution: candidate.workedSolution, options: candidate.options };
  }
  throw new Error('Could not find a unique mathematically valid variant for ' + question.questionId + '.');
}
function auditFields(question: DraftQuestion) {
  return {
    questionId: question.questionId,
    normalizedPrompt: normalizeStudentFacingPrompt(question.prompt),
    prompt: question.prompt,
    canonicalAnswer: question.evaluator.canonicalAnswer,
    acceptedEquivalents: question.evaluator.acceptedEquivalentAnswers ?? [],
    options: question.options,
    hintLadder: question.hintLadder,
    workedSolution: question.workedSolution,
    difficulty: question.difficulty,
    purpose: question.purpose,
  };
}
function buildRepairPlan(files: string[]): {
  fileBatches: FileBatch[];
  auditRecords: Array<Record<string, unknown>>;
  summary: Record<string, number>;
} {
  const fileBatches: FileBatch[] = files.map((path) => ({
    path, batch: JSON.parse(readFileSync(path, 'utf8')) as DraftBatch, changed: false,
  }));
  const groups = new Map<string, Array<{ file: FileBatch; question: DraftQuestion }>>();
  const allQuestions: DraftQuestion[] = [];
  for (const file of fileBatches) {
    for (const question of file.batch.questions ?? []) {
      allQuestions.push(question);
      const normalized = normalizeStudentFacingPrompt(question.prompt);
      if (!normalized) continue;
      const group = groups.get(normalized) ?? [];
      group.push({ file, question });
      groups.set(normalized, group);
    }
  }
  const duplicateGroups = [...groups.entries()].filter(([, records]) => records.length > 1).sort(([a], [b]) => a.localeCompare(b));
  const used = new Set(groups.keys());
  const auditRecords: Array<Record<string, unknown>> = [];
  const byTopic = new Map<string, number>();
  for (const records of duplicateGroups.map(([, values]) => values)) {
    const first = records[0].question;
    for (const record of records) {
      if (record.question.microTopicId !== first.microTopicId) {
        throw new Error('Cross-topic duplicate stem cannot be repaired safely: ' + first.questionId + ' / ' + record.question.questionId);
      }
      if (record.question.answer !== first.answer || record.question.workedSolution !== first.workedSolution) {
        throw new Error('Duplicate group contains different answer/solution content; source reconciliation required: ' + record.question.questionId);
      }
    }
    for (const record of records.slice(1)) {
      const question = record.question;
      const before = auditFields(question);
      const variant = createP1DuplicateVariant(question, used);
      question.prompt = variant.prompt;
      question.answer = variant.answer;
      question.evaluator.canonicalAnswer = variant.answer;
      question.workedSolution = variant.workedSolution;
      if (variant.options) question.options = variant.options;
      used.add(normalizeStudentFacingPrompt(variant.prompt));
      record.file.changed = true;
      byTopic.set(question.microTopicId, (byTopic.get(question.microTopicId) ?? 0) + 1);
      auditRecords.push({
        sourceFile: relative(process.cwd(), record.file.path).replace(/\\/g, '/'),
        before,
        after: auditFields(question),
      });
    }
  }
  const finalPrompts = new Set<string>();
  for (const question of allQuestions) {
    const normalized = normalizeStudentFacingPrompt(question.prompt);
    if (!normalized || finalPrompts.has(normalized)) {
      throw new Error('P1 duplicate repair plan still has an empty or duplicate prompt at ' + question.questionId + '.');
    }
    finalPrompts.add(normalized);
    if (question.answer !== question.evaluator.canonicalAnswer) {
      throw new Error('P1 answer/evaluator mismatch after repair: ' + question.questionId);
    }
  }
  return {
    fileBatches, auditRecords,
    summary: {
      filesChecked: fileBatches.length,
      questionsChecked: allQuestions.length,
      uniquePromptsAfterRepair: finalPrompts.size,
      duplicateGroupsBeforeRepair: duplicateGroups.length,
      duplicateRecordsRepaired: auditRecords.length,
      filesChanged: fileBatches.filter((file) => file.changed).length,
      ...Object.fromEntries([...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}
function run(): void {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  if (!existsSync(ROOT)) throw new Error('Question draft directory not found: ' + ROOT);
  const files = collectJsonFiles(ROOT).filter((path) =>
    /^sg-math-p1-[^/]+\/level-\d+\.json$/.test(relative(ROOT, path).replace(/\\/g, '/')),
  );
  const plan = buildRepairPlan(files);
  if (plan.summary.duplicateRecordsRepaired !== 2787) {
    throw new Error('Expected 2,787 P1 duplicate records to repair; planned ' + plan.summary.duplicateRecordsRepaired + '.');
  }
  if (apply) {
    for (const file of plan.fileBatches) {
      if (file.changed) writeFileSync(file.path, JSON.stringify(file.batch, null, 2) + '\n', 'utf8');
    }
    mkdirSync(join(process.cwd(), 'content', 'reports'), { recursive: true });
    writeFileSync(AUDIT_PATH, JSON.stringify({
      schemaVersion: 'p1-duplicate-stem-repair-audit-v1',
      summary: plan.summary,
      records: plan.auditRecords,
      destructiveActionsPerformed: false,
    }, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({
    status: apply ? 'APPLIED' : 'DRY_RUN_OK',
    writesPerformed: apply,
    auditPath: apply ? relative(process.cwd(), AUDIT_PATH) : null,
    ...plan.summary,
    sampleRepairs: plan.auditRecords.slice(0, 8),
  }, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
 + n + '?',
    ]
    : [
      (n: number) => 'Which set of coins has a total value of ' + n + ' cents?',
      (n: number) => 'At the school fair, which coin set makes ' + n + ' cents?',
      (n: number) => 'Choose the coins that add up to ' + n + ' cents.',
      (n: number) => 'Which combination of coins is worth ' + n + ' cents altogether?',
      (n: number) => 'Select the set of coins whose values total ' + n + ' cents.',
      (n: number) => 'A coin purse contains coins. Which set is worth ' + n + ' cents?',
      (n: number) => 'Find the coin combination that totals ' + n + ' cents.',
      (n: number) => 'Which group of coins gives exactly ' + n + ' cents?',
      (n: number) => 'Find a set of coins worth exactly ' + n + ' cents.',
      (n: number) => 'A shopkeeper counts coins with a total of ' + n + ' cents. Which set matches?',
      (n: number) => 'Choose the coin values that combine to make ' + n + ' cents.',
      (n: number) => 'Which collection of coins is equal to ' + n + ' cents?',
    ];
  const format = (values: number[]) => dollars
    ? values.map((value) => '$' + value).join(' + ')
    : values.map((value) => value + '¢').join(' + ');
  for (let target = 5; target <= 100; target += 5) {
    const correctSets = makeMoneyCombinations(denominations, target);
    if (correctSets.length === 0) continue;
    const lower = target > 5 ? target - 5 : target + 10;
    const upper = target < 100 ? target + 5 : target - 10;
    const wrongOneSets = makeMoneyCombinations(denominations, lower);
    const wrongTwoSets = makeMoneyCombinations(denominations, upper);
    if (!wrongOneSets.length || !wrongTwoSets.length) continue;
    const seed = hashString(question.questionId + ':' + target);
    const correct = correctSets[seed % correctSets.length];
    const wrongOne = wrongOneSets[(seed + 1) % wrongOneSets.length];
    const wrongTwo = wrongTwoSets[(seed + 2) % wrongTwoSets.length];
    const options = [
      { id: 'a', label: format(correct) },
      { id: 'b', label: format(wrongOne) },
      { id: 'c', label: format(wrongTwo) },
    ];
    const solution = 'The values in the correct set add to ' + target + ' ' + unit + ': ' + format(correct) + '.';
    for (const template of templates) {
      variants.push({ promptNumbers: [target], prompt: template(target), answer: 'a', options, workedSolution: solution });
    }
  }
  return variants;
}
function choiceCandidatesFor(question: DraftQuestion): Variant[] {
  switch (question.microTopicId) {
    case 'sg-math-p1-add-concept': return addConceptChoiceCandidates(question);
    case 'sg-math-p1-div-share': return divisionChoiceCandidates(question);
    case 'sg-math-p1-mult-groups': return multiplicationChoiceCandidates(question);
    case 'sg-math-p1-sub-concept': return subtractionConceptChoiceCandidates(question);
    case 'sg-math-p1-money': return moneyChoiceCandidates(question);
    default: throw new Error('No deterministic single-choice P1 duplicate repair exists for ' + question.microTopicId + '.');
  }
}
export function createP1DuplicateVariant(
  question: DraftQuestion,
  usedNormalizedPrompts: ReadonlySet<string>,
): { prompt: string; answer: string; workedSolution: string; options?: Array<{ id: string; label: string }> } {
  if (!question.evaluator || question.evaluator.canonicalAnswer !== question.answer) {
    throw new Error('P1 answer/evaluator mismatch before repair: ' + question.questionId);
  }
  let candidates: Variant[];
  if (question.format === 'numeric_input') {
    if ((question.options?.length ?? 0) !== 0) {
      throw new Error('Numeric-input P1 records must not contain options: ' + question.questionId);
    }
    candidates = candidatesFor(question);
  } else if (question.format === 'single_choice') {
    if ((question.options?.length ?? 0) < 2 || question.evaluator.type !== 'exact_choice') {
      throw new Error('Single-choice P1 records require exact-choice evaluation and options: ' + question.questionId);
    }
    candidates = choiceCandidatesFor(question);
  } else {
    throw new Error('Unsupported P1 duplicate question format: ' + question.questionId + ' (' + question.format + ')');
  }
  if (candidates.length === 0) throw new Error('No candidate variants generated for ' + question.questionId + '.');
  const start = hashString(question.questionId) % candidates.length;
  for (let offset = 0; offset < candidates.length; offset += 1) {
    const candidate = candidates[(start + offset) % candidates.length];
    if (question.format === 'numeric_input' && candidate.answer === question.answer) continue;
    const prompt = candidate.prompt ?? replacePromptNumbers(question.prompt, candidate.promptNumbers);
    const normalized = normalizeStudentFacingPrompt(prompt);
    if (!normalized || usedNormalizedPrompts.has(normalized)) continue;
    if (question.format === 'single_choice') {
      if (!candidate.options || candidate.options.length !== 3 || candidate.options[0].id !== 'a' || candidate.answer !== 'a') {
        throw new Error('Generated single-choice variant has an invalid option set: ' + question.questionId);
      }
      const labels = candidate.options.map((option) => option.label);
      if (new Set(labels).size !== labels.length) {
        throw new Error('Generated single-choice variant has duplicate options: ' + question.questionId);
      }
    }
    return { prompt, answer: candidate.answer, workedSolution: candidate.workedSolution, options: candidate.options };
  }
  throw new Error('Could not find a unique mathematically valid variant for ' + question.questionId + '.');
}
function auditFields(question: DraftQuestion) {
  return {
    questionId: question.questionId,
    normalizedPrompt: normalizeStudentFacingPrompt(question.prompt),
    prompt: question.prompt,
    canonicalAnswer: question.evaluator.canonicalAnswer,
    acceptedEquivalents: question.evaluator.acceptedEquivalentAnswers ?? [],
    options: question.options,
    hintLadder: question.hintLadder,
    workedSolution: question.workedSolution,
    difficulty: question.difficulty,
    purpose: question.purpose,
  };
}
function buildRepairPlan(files: string[]): {
  fileBatches: FileBatch[];
  auditRecords: Array<Record<string, unknown>>;
  summary: Record<string, number>;
} {
  const fileBatches: FileBatch[] = files.map((path) => ({
    path, batch: JSON.parse(readFileSync(path, 'utf8')) as DraftBatch, changed: false,
  }));
  const groups = new Map<string, Array<{ file: FileBatch; question: DraftQuestion }>>();
  const allQuestions: DraftQuestion[] = [];
  for (const file of fileBatches) {
    for (const question of file.batch.questions ?? []) {
      allQuestions.push(question);
      const normalized = normalizeStudentFacingPrompt(question.prompt);
      if (!normalized) continue;
      const group = groups.get(normalized) ?? [];
      group.push({ file, question });
      groups.set(normalized, group);
    }
  }
  const duplicateGroups = [...groups.entries()].filter(([, records]) => records.length > 1).sort(([a], [b]) => a.localeCompare(b));
  const used = new Set(groups.keys());
  const auditRecords: Array<Record<string, unknown>> = [];
  const byTopic = new Map<string, number>();
  for (const records of duplicateGroups.map(([, values]) => values)) {
    const first = records[0].question;
    for (const record of records) {
      if (record.question.microTopicId !== first.microTopicId) {
        throw new Error('Cross-topic duplicate stem cannot be repaired safely: ' + first.questionId + ' / ' + record.question.questionId);
      }
      if (record.question.answer !== first.answer || record.question.workedSolution !== first.workedSolution) {
        throw new Error('Duplicate group contains different answer/solution content; source reconciliation required: ' + record.question.questionId);
      }
    }
    for (const record of records.slice(1)) {
      const question = record.question;
      const before = auditFields(question);
      const variant = createP1DuplicateVariant(question, used);
      question.prompt = variant.prompt;
      question.answer = variant.answer;
      question.evaluator.canonicalAnswer = variant.answer;
      question.workedSolution = variant.workedSolution;
      if (variant.options) question.options = variant.options;
      used.add(normalizeStudentFacingPrompt(variant.prompt));
      record.file.changed = true;
      byTopic.set(question.microTopicId, (byTopic.get(question.microTopicId) ?? 0) + 1);
      auditRecords.push({
        sourceFile: relative(process.cwd(), record.file.path).replace(/\\/g, '/'),
        before,
        after: auditFields(question),
      });
    }
  }
  const finalPrompts = new Set<string>();
  for (const question of allQuestions) {
    const normalized = normalizeStudentFacingPrompt(question.prompt);
    if (!normalized || finalPrompts.has(normalized)) {
      throw new Error('P1 duplicate repair plan still has an empty or duplicate prompt at ' + question.questionId + '.');
    }
    finalPrompts.add(normalized);
    if (question.answer !== question.evaluator.canonicalAnswer) {
      throw new Error('P1 answer/evaluator mismatch after repair: ' + question.questionId);
    }
  }
  return {
    fileBatches, auditRecords,
    summary: {
      filesChecked: fileBatches.length,
      questionsChecked: allQuestions.length,
      uniquePromptsAfterRepair: finalPrompts.size,
      duplicateGroupsBeforeRepair: duplicateGroups.length,
      duplicateRecordsRepaired: auditRecords.length,
      filesChanged: fileBatches.filter((file) => file.changed).length,
      ...Object.fromEntries([...byTopic.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}
function run(): void {
  const apply = process.argv.includes('--apply');
  if (apply && process.argv.includes('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  if (!existsSync(ROOT)) throw new Error('Question draft directory not found: ' + ROOT);
  const files = collectJsonFiles(ROOT).filter((path) =>
    /^sg-math-p1-[^/]+\/level-\d+\.json$/.test(relative(ROOT, path).replace(/\\/g, '/')),
  );
  const plan = buildRepairPlan(files);
  if (plan.summary.duplicateRecordsRepaired !== 2787) {
    throw new Error('Expected 2,787 P1 duplicate records to repair; planned ' + plan.summary.duplicateRecordsRepaired + '.');
  }
  if (apply) {
    for (const file of plan.fileBatches) {
      if (file.changed) writeFileSync(file.path, JSON.stringify(file.batch, null, 2) + '\n', 'utf8');
    }
    mkdirSync(join(process.cwd(), 'content', 'reports'), { recursive: true });
    writeFileSync(AUDIT_PATH, JSON.stringify({
      schemaVersion: 'p1-duplicate-stem-repair-audit-v1',
      summary: plan.summary,
      records: plan.auditRecords,
      destructiveActionsPerformed: false,
    }, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({
    status: apply ? 'APPLIED' : 'DRY_RUN_OK',
    writesPerformed: apply,
    auditPath: apply ? relative(process.cwd(), AUDIT_PATH) : null,
    ...plan.summary,
    sampleRepairs: plan.auditRecords.slice(0, 8),
  }, null, 2));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
