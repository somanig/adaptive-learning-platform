import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../content/taxonomy/mathTopicCatalog';
import { normalizeStudentFacingPrompt } from '../content/taxonomy/questionBankPrompt';
import {
  P5_PURPOSES, P5_TOPIC_AUTHORS, PER_PURPOSE, buildP5Batches,
} from '../scripts/draft-p5-topics';

const DRAFT_ROOT = join(process.cwd(), 'content', 'drafts', 'question-bank');

interface DraftQuestion {
  questionId: string; microTopicId: string; grade: string; pathway: string; officialTopicId?: string;
  purpose: string; format: string; prompt: string; answer: string; workedSolution: string;
  hintLadder: Record<string, string>; difficultyLevel: number; studentFacingDifficulty: string;
  publicationStatus: string; requiresHumanReview: boolean; studentHintPolicy: string;
}

function loadTopicDrafts(topicId: string): DraftQuestion[] {
  const dir = join(DRAFT_ROOT, topicId.replace(/^sg-math-/, ''));
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .flatMap((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')).questions as DraftQuestion[]);
}

const draftsByTopic = new Map(Object.keys(P5_TOPIC_AUTHORS).map((topicId) => [topicId, loadTopicDrafts(topicId)]));
const allDrafts = [...draftsByTopic.values()].flat();

describe('P5 question drafts match the authoring pipeline', () => {
  it('authors 800 drafts for every registered P5 topic', () => {
    const catalog = new Map(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((topic) => [topic.id, topic]));
    for (const topicId of Object.keys(P5_TOPIC_AUTHORS)) {
      const topic = catalog.get(topicId);
      assert.ok(topic, 'registered topic ' + topicId + ' is not in the catalog');
      assert.equal(topic.grade, 'P5', topicId);
      assert.ok(['Standard', 'Foundation'].includes(topic.pathway), topicId + ' has an unexpected pathway');
      assert.equal((draftsByTopic.get(topicId) as DraftQuestion[]).length, 800, topicId + ' should hold 800 drafts');
    }
    assert.equal(allDrafts.length, 800 * Object.keys(P5_TOPIC_AUTHORS).length);
  });

  it('keeps the files on disk identical to a fresh generator run', () => {
    for (const topicId of Object.keys(P5_TOPIC_AUTHORS)) {
      const { batches } = buildP5Batches(topicId);
      batches.forEach((batch, index) => {
        const path = join(DRAFT_ROOT, topicId.replace(/^sg-math-/, ''), 'level-' + String(index + 1).padStart(2, '0') + '.json');
        assert.equal(readFileSync(path, 'utf8'), JSON.stringify(batch, null, 2) + '\n', path + ' has drifted from the generator');
      });
    }
  });

  it('carries twenty questions per purpose at every internal level', () => {
    for (const [topicId, drafts] of draftsByTopic) {
      for (let level = 1; level <= 10; level += 1) {
        const atLevel = drafts.filter((draft) => draft.difficultyLevel === level);
        assert.equal(atLevel.length, 80, topicId + ' level ' + level);
        for (const purpose of P5_PURPOSES) {
          assert.equal(atLevel.filter((draft) => draft.purpose === purpose).length, PER_PURPOSE, topicId + ' level ' + level + ' ' + purpose);
        }
        const band = level <= 3 ? 'Basic' : level <= 7 ? 'Medium' : 'Expert';
        assert.ok(atLevel.every((draft) => draft.studentFacingDifficulty === band), topicId + ' level ' + level + ' band');
      }
    }
  });

  it('maps every draft to a P5 topic in the official catalog', () => {
    const catalog = new Map(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((topic) => [topic.id, topic]));
    for (const draft of allDrafts) {
      const topic = catalog.get(draft.microTopicId);
      assert.ok(topic, 'unknown micro topic ' + draft.microTopicId);
      assert.equal(draft.grade, 'P5');
      assert.equal(draft.pathway, topic.pathway, draft.questionId);
      assert.equal(draft.officialTopicId, topic.officialTopicId, draft.questionId);
      assert.equal(topic.grade, 'P5');
    }
  });

  it('keeps every draft unpublished and awaiting human review', () => {
    for (const draft of allDrafts) {
      assert.equal(draft.publicationStatus, 'unpublished_draft', draft.questionId);
      assert.equal(draft.requiresHumanReview, true, draft.questionId);
    }
  });

  it('gives guided and transfer drafts a four-layer hint ladder and starts the rest unassisted', () => {
    for (const draft of allDrafts) {
      const layers = ['L0', 'L1', 'L2', 'L3'].map((key) => draft.hintLadder[key]?.trim());
      assert.ok(layers.every((layer) => layer && layer.length > 10), draft.questionId + ' hint ladder');
      if (draft.purpose === 'guided_practice' || draft.purpose === 'transfer') {
        assert.equal(new Set(layers).size, 4, draft.questionId + ' repeats a hint layer');
      } else {
        assert.match(draft.studentHintPolicy, /unassisted/i, draft.questionId);
      }
    }
  });

  it('keeps prompts unique across the whole P5 bank', () => {
    const seen = new Map<string, string>();
    for (const draft of allDrafts) {
      const key = normalizeStudentFacingPrompt(draft.prompt);
      const previous = seen.get(key);
      assert.equal(previous, undefined, draft.questionId + ' repeats ' + previous);
      seen.set(key, draft.questionId);
    }
  });

  it('keeps learner-facing text free of personal detail', () => {
    for (const draft of allDrafts) {
      const text = draft.prompt + ' ' + draft.workedSolution;
      assert.doesNotMatch(text, /@|\.com|https?:|\b(?:he|she|his|her)\b/i, draft.questionId);
    }
  });
});


/**
 * Independent answer checks. Each entry pairs a prompt family with the arithmetic
 * a reviewer would use. Numbers are the prompt's numbers, in prompt order, and the
 * percentage is separated from the amount where a family states both.
 */
type FamilyCheck = {
  pattern: RegExp;
  answer?: (numbers: number[], percent?: number) => number;
  /** Fraction answers are canonical improper fractions in lowest terms. */
  answerText?: (numbers: number[], percent?: number) => string;
};

function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

function reduced(numerator: number, denominator: number): string {
  const divisor = gcd(numerator, denominator);
  return numerator / divisor + '/' + denominator / divisor;
}

function checkFamily(draft: DraftQuestion, checks: readonly FamilyCheck[]) {
  const matched = checks.filter((check) => check.pattern.test(draft.prompt));
  assert.equal(matched.length, 1, draft.questionId + ' matched ' + matched.length + ' families: ' + draft.prompt);
  const numbers = (draft.prompt.replace(/(\d+)%/g, '').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  const percent = draft.prompt.match(/(\d+)%/);
  const check = matched[0];
  if (check.answerText) {
    const expectedText = check.answerText(numbers, percent ? Number(percent[1]) : undefined);
    assert.equal(draft.format, 'fraction_input', draft.questionId + ' should take a fraction answer');
    assert.equal(draft.answer, expectedText, draft.questionId + ': ' + draft.prompt);
    return;
  }
  const expected = (check.answer as NonNullable<FamilyCheck['answer']>)(numbers, percent ? Number(percent[1]) : undefined);
  assert.ok(Number.isFinite(expected), draft.questionId + ' produced a non-finite expectation');
  assert.equal(Number(draft.answer), Number(expected.toFixed(10)), draft.questionId + ': ' + draft.prompt);
}

const ORDER_OF_OPERATIONS_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Evaluate (\d+) \+ (\d+) × (\d+)\.$/, answer: (n) => n[0] + n[1] * n[2] },
  { pattern: /^Evaluate (\d+) × (\d+) − (\d+)\.$/, answer: (n) => n[0] * n[1] - n[2] },
  { pattern: /^Evaluate \((\d+) \+ (\d+)\) × (\d+), starting with the bracket\.$/, answer: (n) => (n[0] + n[1]) * n[2] },
  { pattern: /^Evaluate (\d+) × (\d+) \+ (\d+) × (\d+)\.$/, answer: (n) => n[0] * n[1] + n[2] * n[3] },
  { pattern: /^Evaluate (\d+) \+ (\d+) × (\d+) − (\d+)\.$/, answer: (n) => n[0] + n[1] * n[2] - n[3] },
  { pattern: /^Work out (\d+) × \((\d+) \+ (\d+)\), starting with the bracket\.$/, answer: (n) => n[0] * (n[1] + n[2]) },
  { pattern: /^Work out (\d+) × (\d+) \+ (\d+) × (\d+)\.$/, answer: (n) => n[0] * n[1] + n[2] * n[3] },
  { pattern: /^Work out (\d+) × (\d+) − (\d+)\.$/, answer: (n) => n[0] * n[1] - n[2] },
  { pattern: /^Work out (\d+) × \((\d+) \+ (\d+)\) − (\d+)\.$/, answer: (n) => n[0] * (n[1] + n[2]) - n[3] },
  { pattern: /^Work out (\d+) \+ (\d+) × (\d+) − (\d+)\.$/, answer: (n) => n[0] + n[1] * n[2] - n[3] },
  { pattern: /^A box holds (\d+) pencils\. (\d+) full boxes are packed, then (\d+) loose pencils/, answer: (n) => n[0] * n[1] + n[2] },
  { pattern: /^Each notebook costs \$(\d+)\. A pupil buys (\d+) notebooks and pays with \$(\d+)\./, answer: (n) => n[2] - n[0] * n[1] },
  { pattern: /^(\d+) rows of (\d+) chairs are set up, and (\d+) more chairs/, answer: (n) => n[0] * n[1] + n[2] },
  { pattern: /^Pens cost \$(\d+) each and rulers cost \$(\d+) each\. What is the total cost in dollars of (\d+) pens and (\d+) rulers\?$/, answer: (n) => n[0] * n[2] + n[1] * n[3] },
  { pattern: /^A baker fills (\d+) trays with (\d+) buns each and then sells (\d+) buns/, answer: (n) => n[0] * n[1] - n[2] },
  { pattern: /^In (\d+) \+ (\d+) × (\d+), which operation is worked out first\?/, answer: (n) => n[1] * n[2] },
  { pattern: /^In the bracketed expression \((\d+) \+ (\d+)\) × (\d+), which operation/, answer: (n) => n[0] + n[1] },
  { pattern: /^Recall the precedence rule, then work out (\d+) × (\d+) \+ (\d+)\.$/, answer: (n) => n[0] * n[1] + n[2] },
  { pattern: /^Recall the precedence rule, then work out (\d+) \+ (\d+) × (\d+)\.$/, answer: (n) => n[0] + n[1] * n[2] },
  { pattern: /^Compare \((\d+) \+ (\d+)\) × (\d+) with (\d+) \+ (\d+) × (\d+)\./, answer: (n) => Math.max((n[0] + n[1]) * n[2], n[3] + n[4] * n[5]) },
];

const PERCENTAGE_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Find (\d+)% of (\d+)\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^A pack holds (\d+) cards and 25% of the cards are gold\./, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Find 50% of (\d+) cm\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^What is (\d+)% of (\d+) kg\?$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^What is 75% of (\d+) litres\?$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Work out (\d+)% of (\d+)\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^A shop has (\d+) items and (\d+)% of them are sold\./, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Work out 40% of (\d+) m\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Work out 60% of (\d+) g\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Work out (\d+)% of (\d+) marks\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^(\d+) learners were asked about transport and (\d+)% of them walk/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^A bag costs \$(\d+) and the price is reduced by 25%\./, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^A family saves 10% of \$(\d+) each month\./, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Half of the (\d+) stickers in a pack are round\. What percentage/, answer: () => 50 },
  { pattern: /^A shop sells (\d+)% of its (\d+) books in one week\./, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Recall the meaning of percent: how many hundredths is (\d+)%\?/, answer: (_n, p) => (p as number) / 100 },
  { pattern: /^Recall the quarter fact: what is 25% of (\d+)\?$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Recall the half fact: what is 50% of (\d+)\?$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Recall the whole fact: what is 100% of (\d+)\?$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Recall the three-quarter fact: what is 75% of (\d+)\?$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
];

const TRIANGLE_AREA_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^A triangle has base (\d+) cm and perpendicular height (\d+) cm\. Find its area/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^Find the area in cm² of a triangle with base (\d+) cm and height (\d+) cm\.$/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^A triangular flag has base (\d+) cm and perpendicular height (\d+) cm\. What is its area/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^Find the area in cm² of a triangle whose base is (\d+) cm and whose perpendicular height is (\d+) cm\.$/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^A triangle is drawn with base (\d+) cm and perpendicular height (\d+) cm\. Work out its area/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^A triangle has area (\d+) cm² and base (\d+) cm\. Find its perpendicular height/, answer: (n) => (2 * n[0]) / n[1] },
  { pattern: /^A triangle has area (\d+) cm² and perpendicular height (\d+) cm\. Find its base/, answer: (n) => (2 * n[0]) / n[1] },
  { pattern: /^Work out the area in cm² of a triangle with base (\d+) cm and perpendicular height (\d+) cm\.$/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^A triangle of area (\d+) cm² has base (\d+) cm\. What is its perpendicular height/, answer: (n) => (2 * n[0]) / n[1] },
  { pattern: /^A triangle of area (\d+) cm² has perpendicular height (\d+) cm\. What is its base/, answer: (n) => (2 * n[0]) / n[1] },
  { pattern: /^A rectangle (\d+) cm by (\d+) cm is cut along a diagonal/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^A garden is shaped like a triangle with base (\d+) m and perpendicular height (\d+) m\./, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^Three identical triangles each have base (\d+) cm and perpendicular height (\d+) cm\./, answer: (n) => (3 * n[0] * n[1]) / 2 },
  { pattern: /^A triangular pennant has area (\d+) cm² and base (\d+) cm\./, answer: (n) => (2 * n[0]) / n[1] },
  { pattern: /^A triangular sign has area (\d+) cm² and perpendicular height (\d+) cm\./, answer: (n) => (2 * n[0]) / n[1] },
  { pattern: /^Recall the triangle area rule: a rectangle (\d+) cm by (\d+) cm is halved/, answer: (n) => (n[0] * n[1]) / 2 },
  { pattern: /^Recall the halving step: work out half of (\d+)\.$/, answer: (n) => n[0] / 2 },
  { pattern: /^Recall the doubling step: work out 2 × (\d+)\.$/, answer: (n) => n[n.length - 1] * 2 },
  { pattern: /^Recall the area unit: a triangle with base (\d+) cm and perpendicular height 2 cm/, answer: (n) => n[0] },
  { pattern: /^Recall the area unit: a triangle with perpendicular height (\d+) cm and base 2 cm/, answer: (n) => n[0] },
];

const DECIMAL_SHIFT_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Work out ([\d.]+) × 10\.$/, answer: (n) => n[0] * 10 },
  { pattern: /^Work out ([\d.]+) × 100\.$/, answer: (n) => n[0] * 100 },
  { pattern: /^Work out ([\d.]+) ÷ 10\.$/, answer: (n) => n[0] / 10 },
  { pattern: /^Work out ([\d.]+) ÷ 100\.$/, answer: (n) => n[0] / 100 },
  { pattern: /^Work out (\d+) × 1000\.$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Find ([\d.]+) ÷ 1000\.$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Convert (\d+) cm to metres/, answer: (n) => n[0] / 100 },
  { pattern: /^Convert (\d+) m to centimetres/, answer: (n) => n[0] * 100 },
  { pattern: /^Find ([\d.]+) × 1000\.$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Convert (\d+) g to kilograms/, answer: (n) => n[0] / 1000 },
  { pattern: /^A ribbon is ([\d.]+) m long and is cut into 10 equal pieces/, answer: (n) => n[0] / 10 },
  { pattern: /^A bottle holds ([\d.]+) litres of juice\. How many litres do 100/, answer: (n) => n[0] * 100 },
  { pattern: /^A packet of rice has a mass of (\d+) g\./, answer: (n) => n[0] * 10 },
  { pattern: /^A sack has a mass of ([\d.]+) kg\./, answer: (n) => n[0] * 1000 },
  { pattern: /^([\d.]+) litres of water is poured equally into 100 cups/, answer: (n) => n[0] / 100 },
  { pattern: /^Recall the place-value rule, then work out ([\d.]+) × 10\.$/, answer: (n) => n[0] * 10 },
  { pattern: /^Recall the place-value rule, then work out ([\d.]+) ÷ 10\.$/, answer: (n) => n[0] / 10 },
  { pattern: /^Recall the place-value rule, then work out ([\d.]+) × 100\.$/, answer: (n) => n[0] * 100 },
  { pattern: /^Recall the place-value rule, then work out ([\d.]+) ÷ 100\.$/, answer: (n) => n[0] / 100 },
  { pattern: /^Recall the place-value rule, then work out (\d+) × 1000\.$/, answer: (n) => n[0] * 1000 },
];

const ANGLE_RELATIONS_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Two angles lie on a straight line\. One angle is (\d+)°/, answer: (n) => 180 - n[0] },
  { pattern: /^Two angles fit together to make a right angle\. One angle is (\d+)°/, answer: (n) => 90 - n[0] },
  { pattern: /^Two angles meet at a point\. One angle is (\d+)°/, answer: (n) => 360 - n[0] },
  { pattern: /^Three angles lie on a straight line\. Two of them are (\d+)° and (\d+)°/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^Two straight lines cross\. One angle at the crossing is (\d+)°/, answer: (n) => n[0] },
  { pattern: /^Three angles meet at a point\. Two of them are (\d+)° and (\d+)°/, answer: (n) => 360 - n[0] - n[1] },
  { pattern: /^Work out the angle that makes a straight line with an angle of (\d+)°/, answer: (n) => 180 - n[0] },
  { pattern: /^Work out the angle that completes a right angle with an angle of (\d+)°/, answer: (n) => 90 - n[0] },
  { pattern: /^Two adjacent angles on a straight line are (\d+)° and (\d+)°/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^Work out the angle that completes a full turn with an angle of (\d+)°/, answer: (n) => 360 - n[0] },
  { pattern: /^A ramp leans against a flat floor/, answer: (n) => 180 - n[0] },
  { pattern: /^A fan turns through (\d+)°/, answer: (n) => 360 - n[0] },
  { pattern: /^A plank rests along a straight edge/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^A corner of a page is a right angle\. One part of it is (\d+)°/, answer: (n) => 90 - n[0] },
  { pattern: /^Two straight lines cross at a point\. One pair of vertically opposite angles is (\d+)° each and another pair is (\d+)°/, answer: () => 360 },
  { pattern: /^Recall the straight-line fact: one angle on a line is (\d+)°/, answer: (n) => 180 - n[0] },
  { pattern: /^Recall the full-turn fact: one angle at a point is (\d+)°/, answer: (n) => 360 - n[0] },
  { pattern: /^Recall the right-angle fact: one part of a right angle is (\d+)°/, answer: (n) => 90 - n[0] },
  { pattern: /^Recall the vertical-angle fact: two lines cross and one angle is (\d+)°/, answer: (n) => n[0] },
  { pattern: /^Recall the straight-line total: an angle of (\d+)° sits on a line/, answer: () => 180 },
];

const RATE_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^A shop sells pencils at \$(\d+) each\. What is the cost in dollars of (\d+) pencils\?$/, answer: (n) => n[0] * n[1] },
  { pattern: /^(\d+) identical books cost \$(\d+)\. What is the cost of one book in dollars\?$/, answer: (n) => n[1] / n[0] },
  { pattern: /^A tap flows at (\d+) litres a minute\. How many litres flow in (\d+) minutes\?$/, answer: (n) => n[0] * n[1] },
  { pattern: /^A car travels (\d+) km on one litre of petrol\. How far does it travel in km on (\d+) litres\?$/, answer: (n) => n[0] * n[1] },
  { pattern: /^(\d+) kg of rice is shared equally into (\d+) bags\. How many kg are in each bag\?$/, answer: (n) => n[0] / n[1] },
  { pattern: /^A train travels (\d+) km in (\d+) hours at a steady speed\. Work out its speed/, answer: (n) => n[0] / n[1] },
  { pattern: /^Work out the cost of one item in dollars when (\d+) items cost \$(\d+) altogether\.$/, answer: (n) => n[1] / n[0] },
  { pattern: /^A printer prints (\d+) pages a minute\. Work out how many pages it prints in (\d+) minutes\.$/, answer: (n) => n[0] * n[1] },
  { pattern: /^A tank receives (\d+) litres in (\d+) hours at a steady rate\. Work out how many litres arrive each hour\.$/, answer: (n) => n[0] / n[1] },
  { pattern: /^A worker packs (\d+) boxes an hour\. Work out how many boxes are packed in (\d+) hours\.$/, answer: (n) => n[0] * n[1] },
  { pattern: /^A 5 kg bag of rice costs \$(\d+)\. What is the cost of one kilogram/, answer: (n) => n[1] / n[0] },
  { pattern: /^A recipe uses (\d+) g of flour for each cake\. How many grams of flour are needed for (\d+) cakes\?$/, answer: (n) => n[0] * n[1] },
  { pattern: /^A bus travels at (\d+) km per hour for (\d+) hours\. How many kilometres/, answer: (n) => n[0] * n[1] },
  { pattern: /^A tap fills (\d+) litres in (\d+) minutes at a steady rate\. How many minutes would it take to fill a tank of (\d+) litres\?$/, answer: (n) => (n[2] / n[0]) * n[1] },
  { pattern: /^A shop sells 3 pens for \$(\d+)\. How much would 9 of the same pens cost/, answer: (n) => (n[1] * n[2]) / n[0] },
  { pattern: /^Recall the unit-rate rule: (\d+) items cost \$(\d+)\. Give the cost of one item/, answer: (n) => n[1] / n[0] },
  { pattern: /^Recall the unit-rate rule: a cyclist rides at (\d+) km per hour for (\d+) hours\. Give the distance/, answer: (n) => n[0] * n[1] },
  { pattern: /^Recall the unit-rate rule: a pump moves (\d+) litres in (\d+) hours\. Give the litres each hour\.$/, answer: (n) => n[0] / n[1] },
  { pattern: /^Recall the unit-rate rule: (\d+) bags hold (\d+) kg altogether\. Give the kilograms in each bag\.$/, answer: (n) => n[1] / n[0] },
  { pattern: /^Recall the unit-rate rule: one item costs \$(\d+)\. Give the cost in dollars of (\d+) items\.$/, answer: (n) => n[0] * n[1] },
];

const FRACTION_MULTIPLY_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^What is (\d+)\/3 of (\d+)\?$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Multiply (\d+)\/4 by (\d+)\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^A recipe needs (\d+)\/4 kg of flour for one cake\. How many kg of flour are needed for (\d+) cakes\?$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Find (\d+)\/5 of (\d+) pupils\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^What is (\d+)\/6 of (\d+) minutes\?$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Work out (\d+)\/8 × (\d+)\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Work out (\d+)\/7 of (\d+)\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Work out (\d+)\/9 × (\d+)\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Work out (\d+)\/5 of (\d+) kg\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Find (\d+)\/6 × (\d+)\.$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^A tank is (\d+)\/4 full\. When full the tank holds (\d+) litres\./, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^A class has (\d+) pupils and (\d+)\/5 of them walk/, answer: (n) => (n[1] * n[0]) / n[2] },
  { pattern: /^Each packet holds (\d+)\/8 kg of rice\. How many kg do (\d+) packets hold\?$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^A farmer sells (\d+)\/6 of (\d+) eggs/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^A pupil reads (\d+)\/3 of a (\d+)-page book/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Recall the half rule: what is 1\/2 of (\d+)\?$/, answer: (n) => n[2] / n[1] },
  { pattern: /^Recall the third rule: what is 1\/3 of (\d+)\?$/, answer: (n) => n[2] / n[1] },
  { pattern: /^Recall the quarter rule: what is 1\/4 of (\d+)\?$/, answer: (n) => n[2] / n[1] },
  { pattern: /^Recall the fifth rule: what is (\d+)\/5 of (\d+)\?$/, answer: (n) => (n[0] * n[2]) / n[1] },
  { pattern: /^Recall the whole rule: what is 8\/8 of (\d+)\?$/, answer: (n) => n[2] },
];

const VOLUME_FORMULA_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^A cuboid is (\d+) cm long, (\d+) cm wide and (\d+) cm high\. Find its volume in cm³\.$/, answer: (n) => n[0] * n[1] * n[2] },
  { pattern: /^A cuboid has volume (\d+) cm³, length (\d+) cm and breadth (\d+) cm\. Find its height in cm\.$/, answer: (n) => n[0] / (n[1] * n[2]) },
  { pattern: /^A tank has a base area of (\d+) cm² and a height of (\d+) cm\. Find its volume in cm³\.$/, answer: (n) => n[0] * n[1] },
  { pattern: /^A cuboid of volume (\d+) cm³ is (\d+) cm wide and (\d+) cm high\. Find its length in cm\.$/, answer: (n) => n[0] / (n[1] * n[2]) },
  { pattern: /^A water tank holds (\d+) cm³ when full\. How many litres is that\?$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Work out the volume in cm³ of a cuboid measuring (\d+) cm by (\d+) cm by (\d+) cm\.$/, answer: (n) => n[0] * n[1] * n[2] },
  { pattern: /^Work out the volume in cm³ of a solid with base area (\d+) cm² and height (\d+) cm\.$/, answer: (n) => n[0] * n[1] },
  { pattern: /^Work out the breadth in cm of a cuboid with volume (\d+) cm³, length (\d+) cm and height (\d+) cm\.$/, answer: (n) => n[0] / (n[1] * n[2]) },
  { pattern: /^Work out the volume in cm³ of a container whose base area is (\d+) cm² and whose height is (\d+) cm\.$/, answer: (n) => n[0] * n[1] },
  { pattern: /^Work out the volume in cm³ of a tank that holds (\d+) litres\.$/, answer: (n) => n[0] * 1000 },
  { pattern: /^A fish tank is (\d+) cm long, (\d+) cm wide and (\d+) cm high\. What is its volume in cm³\?$/, answer: (n) => n[0] * n[1] * n[2] },
  { pattern: /^A carton has volume (\d+) cm³ and a square base of (\d+) cm by (\d+) cm\. What is its height in cm\?$/, answer: (n) => n[0] / (n[1] * n[2]) },
  { pattern: /^A box measuring (\d+) cm by (\d+) cm by (\d+) cm is packed with cubes of edge 2 cm\. How many cubes fill the box\?$/, answer: (n) => (n[0] / 2) * (n[1] / 2) * (n[2] / 2) },
  { pattern: /^A swimming pool has a base area of (\d+) m² and a depth of (\d+) m\. What is its volume in m³\?$/, answer: (n) => n[0] * n[1] },
  { pattern: /^A tank of volume (\d+) cm³ is filled with water\. How many litres of water does it hold when one litre is 1000 cm³\?$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Remember the volume rule: multiply (\d+), (\d+) and (\d+)\. Give the volume\.$/, answer: (n) => n[0] * n[1] * n[2] },
  { pattern: /^Remember the volume rule: base area (\d+) cm² and height (\d+) cm\. Give the volume in cm³\.$/, answer: (n) => n[0] * n[1] },
  { pattern: /^Remember the litre rule: a container holds (\d+) litres\. Give its volume in cm³\.$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Remember the volume rule: volume (\d+) cm³ with length (\d+) cm and breadth (\d+) cm\. Give the height in cm\.$/, answer: (n) => n[0] / (n[1] * n[2]) },
  { pattern: /^Remember the litre rule: a tank holds (\d+) cm³\. Give the volume in litres\.$/, answer: (n) => n[0] / 1000 },
];

const TRIANGLE_PROPERTIES_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Two angles of a triangle are (\d+)° and (\d+)°\. Find the third angle in degrees\.$/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^An isosceles triangle has two equal angles of (\d+)° each\. Find the third angle in degrees\.$/, answer: (n) => 180 - 2 * n[0] },
  { pattern: /^A triangle has a right angle and another angle of (\d+)°\. Find the third angle in degrees\.$/, answer: (n) => 90 - n[0] },
  { pattern: /^An equilateral triangle has a perimeter of (\d+) cm and three equal angles\. Find one angle in degrees\.$/, answer: () => 60 },
  { pattern: /^Two angles of a triangle are (\d+)° and (\d+)°\. What is the sum of all three angles in degrees\?$/, answer: () => 180 },
  { pattern: /^Work out the third angle in degrees of a triangle with angles (\d+)° and (\d+)°\.$/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^Work out the third angle in degrees of an isosceles triangle whose two equal angles are (\d+)° each\.$/, answer: (n) => 180 - 2 * n[0] },
  { pattern: /^Work out the third angle in degrees of a right-angled triangle with one angle of (\d+)°\.$/, answer: (n) => 90 - n[0] },
  { pattern: /^Work out one angle in degrees of an equilateral triangle with sides of (\d+) cm\.$/, answer: () => 60 },
  { pattern: /^Work out the angle marked in a triangle whose other two angles are (\d+)° and (\d+)°\.$/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^Two corners of a triangular sail are (\d+)° and (\d+)°\. What is the third corner in degrees\?$/, answer: (n) => 180 - n[0] - n[1] },
  { pattern: /^A roof is an isosceles triangle with two equal base angles of (\d+)°\. How many degrees is the angle at the top\?$/, answer: (n) => 180 - 2 * n[0] },
  { pattern: /^A set square is a right-angled triangle\. One of its other angles is (\d+)°\. How many degrees is the remaining angle\?$/, answer: (n) => 90 - n[0] },
  { pattern: /^Three identical road signs form equilateral triangles with a total perimeter of (\d+) cm\. How many degrees is each angle of one sign\?$/, answer: () => 60 },
  { pattern: /^A triangular tile has angles of (\d+)° and (\d+)° and one right angle\. How many degrees do its three angles add up to\?$/, answer: () => 180 },
  { pattern: /^Remember the triangle angle sum: with one angle of (\d+)°, what is the sum of the other two angles in degrees\?$/, answer: (n) => 180 - n[0] },
  { pattern: /^Remember the isosceles fact: two equal angles of (\d+)° each\. Give the total of those two angles in degrees\.$/, answer: (n) => 2 * n[0] },
  { pattern: /^Remember the right-angle fact: a triangle has a right angle and an angle of (\d+)°\. Give the third angle in degrees\.$/, answer: (n) => 90 - n[0] },
  { pattern: /^Remember the equilateral fact: a triangle has three equal sides of (\d+) cm\. Give one angle in degrees\.$/, answer: () => 60 },
  { pattern: /^Remember the triangle angle sum: one angle is (\d+)°\. Give the total of all three angles in degrees\.$/, answer: () => 180 },
];

const PLACE_VALUE_TENS_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Work out (\d+) × 10\.$/, answer: (n) => n[0] * 10 },
  { pattern: /^Share (\d+) equally into 100 groups\. How many are in each group\?$/, answer: (n) => n[0] / 100 },
  { pattern: /^Share (\d+) equally into 10 groups\. How many are in each group\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^How many tens are in (\d+)\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^How many hundreds are in (\d+)\?$/, answer: (n) => n[0] / 100 },
  { pattern: /^Work out (\d+) × 1000\.$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Share (\d+) equally into 1000 groups\. How many are in each group\?$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Work out (\d+) × 30\.$/, answer: (n) => n[0] * 30 },
  { pattern: /^Share (\d+) equally into 30 groups\. How many are in each group\?$/, answer: (n) => n[0] / 30 },
  { pattern: /^Work out (\d+) × 40\.$/, answer: (n) => n[0] * 40 },
  { pattern: /^A box holds 100 paper clips\. How many clips are in (\d+) boxes\?$/, answer: (n) => n[1] * 100 },
  { pattern: /^A factory packs (\d+) bottles into boxes of 100\. How many boxes are filled\?$/, answer: (n) => n[0] / 100 },
  { pattern: /^A ribbon (\d+) cm long is cut into 10 equal pieces\. How long is each piece in cm\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^A tank holds (\d+) litres of water\. How many 10-litre buckets can be filled from it\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^Each packet has a mass of (\d+) g\. What is the total mass in g of 1000 packets\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Remember the zeros rule, then work out (\d+) × 10\.$/, answer: (n) => n[0] * 10 },
  { pattern: /^Remember the zeros rule, then share (\d+) equally into 10 groups\.$/, answer: (n) => n[0] / 10 },
  { pattern: /^Remember the zeros rule, then work out (\d+) × 100\.$/, answer: (n) => n[0] * 100 },
  { pattern: /^Remember the zeros rule, then share (\d+) equally into 100 groups\.$/, answer: (n) => n[0] / 100 },
  { pattern: /^Remember the zeros rule: how many tens are in (\d+)\?$/, answer: (n) => n[0] / 10 },
];

const QUAD_PROPERTIES_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Three angles of a quadrilateral are (\d+)°, (\d+)° and (\d+)°\. Find the fourth angle in degrees\.$/, answer: (n) => 360 - n[0] - n[1] - n[2] },
  { pattern: /^A quadrilateral has two angles of (\d+)° each and a third angle of (\d+)°\. Find the fourth angle in degrees\.$/, answer: (n) => 360 - 2 * n[0] - n[1] },
  { pattern: /^A rectangle is (\d+) cm by (\d+) cm\. Find one of its angles in degrees\.$/, answer: () => 90 },
  { pattern: /^A square has a perimeter of (\d+) cm\. Find one of its angles in degrees\.$/, answer: () => 90 },
  { pattern: /^Three angles of a quadrilateral are (\d+)°, (\d+)° and (\d+)°\. What is the sum of all four angles in degrees\?$/, answer: () => 360 },
  { pattern: /^Work out the fourth angle in degrees of a quadrilateral with angles (\d+)°, (\d+)° and (\d+)°\.$/, answer: (n) => 360 - n[0] - n[1] - n[2] },
  { pattern: /^Work out the angle next to an angle of (\d+)° in a parallelogram\./, answer: (n) => 180 - n[0] },
  { pattern: /^Work out the angle opposite an angle of (\d+)° in a parallelogram\./, answer: (n) => n[0] },
  { pattern: /^Work out one angle in degrees of a square with sides of (\d+) cm\.$/, answer: () => 90 },
  { pattern: /^Work out the fourth angle in degrees of a quadrilateral with two angles of (\d+)° each and one of (\d+)°\.$/, answer: (n) => 360 - 2 * n[0] - n[1] },
  { pattern: /^A garden is shaped like a quadrilateral with three corners/, answer: (n) => 360 - n[0] - n[1] - n[2] },
  { pattern: /^A kite has two equal angles where the long sides meet/, answer: (n) => n[0] },
  { pattern: /^A trapezium has two angles of (\d+)° each and one angle of (\d+)°/, answer: (n) => 360 - 2 * n[0] - n[1] },
  { pattern: /^A window is a rectangle (\d+) cm wide and (\d+) cm tall\. How many degrees are in each of its four angles\?$/, answer: () => 90 },
  { pattern: /^A sign is a quadrilateral with corners/, answer: () => 360 },
  { pattern: /^Remember the quadrilateral angle sum: with one angle of (\d+)°/, answer: (n) => 360 - n[0] },
  { pattern: /^Remember the parallelogram fact: next to an angle of (\d+)°/, answer: () => 180 },
  { pattern: /^Remember the rectangle fact: one angle of a rectangle is (\d+)°/, answer: () => 90 },
  { pattern: /^Remember the square fact: a square has sides of (\d+) cm\. Give one angle in degrees\.$/, answer: () => 90 },
  { pattern: /^Remember the quadrilateral angle sum: one angle is (\d+)°\. Give the total of all four angles in degrees\.$/, answer: () => 360 },
];

const PERCENT_QUANTITY_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Calculate (\d+)% of (\d+)\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^(\d+) is (\d+)% of what number\?$/, answer: (n, p) => (n[0] * 100) / (p as number) },
  { pattern: /^After a (\d+)% discount a bag costs \$(\d+)\. What was the price before the discount\?$/, answer: (n, p) => (n[0] * 100) / (100 - (p as number)) },
  { pattern: /^A price is increased by (\d+)%\. The increase is \$(\d+)\. What was the price before the increase\?$/, answer: (n, p) => (n[0] * 100) / (p as number) },
  { pattern: /^Find the whole amount when (\d+)% of it is (\d+)\.$/, answer: (n, p) => (n[0] * 100) / (p as number) },
  { pattern: /^Work out (\d+)% of (\d+) tickets\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^Work out the number that (\d+) is (\d+)% of\.$/, answer: (n, p) => (n[0] * 100) / (p as number) },
  { pattern: /^A quarter of a sum is \$(\d+)\. Work out the sum in dollars\.$/, answer: (n) => n[0] * 4 },
  { pattern: /^A (\d+)% reduction on a coat saves \$(\d+)\. Work out the price before the reduction\.$/, answer: (n, p) => (n[0] * 100) / (p as number) },
  { pattern: /^Work out (\d+)% of (\d+) marks\.$/, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^A school has (\d+) pupils and (\d+)% of them travel by bus\./, answer: (n, p) => (n[0] * (p as number)) / 100 },
  { pattern: /^A ticket now costs \$(\d+) after a (\d+)% rise\. What did it cost before the rise\?$/, answer: (n, p) => (n[0] * 100) / (100 + (p as number)) },
  { pattern: /^A shop cuts every price by (\d+)%\. A jacket now costs \$(\d+)\./, answer: (n, p) => (n[0] * 100) / (100 - (p as number)) },
  { pattern: /^(\d+) learners are (\d+)% of a year group\./, answer: (n, p) => (n[0] * 100) / (p as number) },
  { pattern: /^A tank is half full and holds (\d+) litres\./, answer: (n) => n[0] * 2 },
  { pattern: /^Remember the percent rule: 1% of (\d+) is how many\?$/, answer: (n) => n[0] / 100 },
  { pattern: /^Remember the percent rule: 10% of (\d+) is how many\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^Remember the percent rule: 50% of (\d+) is how many\?$/, answer: (n) => n[0] / 2 },
  { pattern: /^Remember the percent rule: 25% of (\d+) is how many\?$/, answer: (n) => n[0] / 4 },
  { pattern: /^Remember the percent rule: (\d+) out of (\d+) is what percentage\?$/, answer: (n) => (n[0] * 100) / n[1] },
];

const DECIMAL_UNITS_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^How many grams are in ([\d.]+) kg\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^How many metres are in ([\d.]+) km\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^How many millilitres are in ([\d.]+) litres\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^How many centimetres are in (\d+) mm\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^How many kilograms are in (\d+) g\?$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Convert ([\d.]+) kg to grams\./, answer: (n) => n[0] * 1000 },
  { pattern: /^Convert ([\d.]+) km to metres\./, answer: (n) => n[0] * 1000 },
  { pattern: /^Convert ([\d.]+) litres to millilitres\./, answer: (n) => n[0] * 1000 },
  { pattern: /^Convert (\d+) mm to centimetres\./, answer: (n) => n[0] / 10 },
  { pattern: /^Convert (\d+) g to kilograms\./, answer: (n) => n[0] / 1000 },
  { pattern: /^A recipe needs ([\d.]+) kg of flour\./, answer: (n) => n[0] * 1000 },
  { pattern: /^A runner completes ([\d.]+) km\./, answer: (n) => n[0] * 1000 },
  { pattern: /^A bottle holds ([\d.]+) litres of water\./, answer: (n) => n[0] * 1000 },
  { pattern: /^A screw is (\d+) mm long\./, answer: (n) => n[0] / 10 },
  { pattern: /^A parcel has a mass of (\d+) g\./, answer: (n) => n[0] / 1000 },
  { pattern: /^Remember the metric rule: how many grams are in ([\d.]+) kg\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Remember the metric rule: how many metres are in ([\d.]+) km\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Remember the metric rule: how many millilitres are in ([\d.]+) litres\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Remember the metric rule: how many centimetres are in (\d+) mm\?$/, answer: (n) => n[0] / 10 },
  { pattern: /^Remember the metric rule: how many kilograms are in (\d+) g\?$/, answer: (n) => n[0] / 1000 },
];

const VOLUME_UNITS_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^How many 1 cm cubes fit in a box (\d+) cm by (\d+) cm by (\d+) cm\?$/, answer: (n) => n.slice(-3).reduce((a, b) => a * b, 1) },
  { pattern: /^A cuboid is built from (\d+) cubes that each have a volume of 1 cm³\./, answer: (n) => n[0] },
  { pattern: /^A cuboid holds (\d+) unit cubes and is (\d+) cubes long and (\d+) cubes wide\. How many cubes high is it\?$/, answer: (n) => n[0] / (n[1] * n[2]) },
  { pattern: /^A container holds (\d+) litres\. How many 1 cm³ cubes would fill it\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Which holds more: a box (\d+) cm by (\d+) cm by (\d+) cm, or a box (\d+) cm by (\d+) cm by (\d+) cm\?/, answer: (n) => Math.max(n[0] * n[1] * n[2], n[3] * n[4] * n[5]) },
  { pattern: /^Work out how many 1 cm cubes fill a box (\d+) cm by (\d+) cm by (\d+) cm\.$/, answer: (n) => n.slice(-3).reduce((a, b) => a * b, 1) },
  { pattern: /^Work out the volume in cm³ of a solid built from (\d+) unit cubes\.$/, answer: (n) => n[0] },
  { pattern: /^Work out how many cubic centimetres are in (\d+) litres\.$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Work out how many litres are in (\d+) cm³\.$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Work out how many unit cubes are needed to build a cuboid of volume (\d+) cm³\.$/, answer: (n) => n[0] },
  { pattern: /^A packing crate is (\d+) cm by (\d+) cm by (\d+) cm\./, answer: (n) => n[0] * n[1] * n[2] },
  { pattern: /^A fish tank holds (\d+) litres of water\. How many cubic centimetres is that\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^A bottle of juice holds (\d+) cm³\. How many litres is that\?$/, answer: (n) => n[0] / 1000 },
  { pattern: /^A shelf is (\d+) cm long and holds a single row of 1 cm cubes\./, answer: (n) => n[0] },
  { pattern: /^A model is built from (\d+) cubes of volume 1 cm³ each\./, answer: (n) => n[0] },
  { pattern: /^Remember the unit-cube rule: (\d+) cubes of volume 1 cm³ each\./, answer: (n) => n[0] },
  { pattern: /^Remember the litre rule: (\d+) litres is how many cm³\?$/, answer: (n) => n[0] * 1000 },
  { pattern: /^Remember the litre rule: (\d+) cm³ is how many litres\?$/, answer: (n) => n[0] / 1000 },
  { pattern: /^Remember the unit-cube rule: a box (\d+) cm by (\d+) cm by (\d+) cm\./, answer: (n) => n[0] * n[1] * n[2] },
  { pattern: /^Remember the litre rule: a tank of (\d+) litres holds how many 1 cm³ cubes\?$/, answer: (n) => n[0] * 1000 },
];

const FRACTION_DIVISION_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Write 3 ÷ (\d+) as a fraction in its simplest form\.$/, answerText: (n) => reduced(3, n[1]) },
  { pattern: /^Write the fraction (\d+)\/(\d+) in its simplest form\.$/, answerText: (n) => reduced(n[0], n[1]) },
  { pattern: /^What is (\d+)\/(\d+) as a decimal\?$/, answer: (n) => n[0] / n[1] },
  { pattern: /^Write (\d+) ÷ 100 as a decimal\.$/, answer: (n) => n[0] / 100 },
  { pattern: /^Write the fraction (\d+)\/(\d+) in its lowest terms\.$/, answerText: (n) => reduced(n[0], n[1]) },
  { pattern: /^Work out 5 ÷ (\d+) and give the answer as a fraction in its simplest form\.$/, answerText: (n) => reduced(5, n[1]) },
  { pattern: /^Work out (\d+)\/(\d+) in its simplest form\.$/, answerText: (n) => reduced(n[0], n[1]) },
  { pattern: /^Work out (\d+)\/(\d+) as a decimal\.$/, answer: (n) => n[0] / n[1] },
  { pattern: /^Work out (\d+) ÷ 10 as a fraction in its simplest form\.$/, answerText: (n) => reduced(n[0], 10) },
  { pattern: /^Work out (\d+) ÷ 1000 as a decimal\.$/, answer: (n) => n[0] / 1000 },
  { pattern: /^A baker shares 3 cakes equally among (\d+) children\./, answerText: (n) => reduced(3, n[1]) },
  { pattern: /^A recipe uses (\d+)\/(\d+) of a bag of flour\./, answerText: (n) => reduced(n[0], n[1]) },
  { pattern: /^A pupil scores (\d+) out of (\d+) in a test\./, answerText: (n) => reduced(n[0], n[1]) },
  { pattern: /^A jug holds 4 litres of juice poured equally into (\d+) glasses\./, answerText: (n) => reduced(4, n[1]) },
  { pattern: /^A model is (\d+)\/(\d+) of the real length\./, answer: (n) => n[0] / n[1] },
  { pattern: /^Remember the decimal fact: write (\d+)\/2 as a decimal\.$/, answer: (n) => n[0] / 2 },
  { pattern: /^Remember the decimal fact: write (\d+)\/4 as a decimal\.$/, answer: (n) => n[0] / 4 },
  { pattern: /^Remember the decimal fact: write (\d+)\/5 as a decimal\.$/, answer: (n) => n[0] / 5 },
  { pattern: /^Remember the fraction fact: write (\d+)\/(\d+) in its simplest form\.$/, answerText: (n) => reduced(n[0], n[1]) },
  { pattern: /^Remember the fraction fact: write (\d+)\/8 as a decimal\.$/, answer: (n) => n[0] / 8 },
];

/** These prompts print [whole, numerator, denominator, numerator, denominator] in that order. */
const FRACTION_ADDSUB_MIXED_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Work out (\d+) 1\/2 \+ (\d+)\/8\./, answerText: (n) => reduced(8 * n[0] + 4 + n[3], 8) },
  { pattern: /^Work out (\d+) 1\/3 \+ (\d+)\/6\./, answerText: (n) => reduced(6 * n[0] + 2 + n[3], 6) },
  { pattern: /^Work out (\d+) 3\/4 − (\d+)\/8\./, answerText: (n) => reduced(8 * n[0] + 6 - n[3], 8) },
  { pattern: /^Work out (\d+) 1\/2 − (\d+)\/8\./, answerText: (n) => reduced(8 * n[0] + 4 - n[3], 8) },
  { pattern: /^What is (\d+) 1\/5 \+ (\d+)\/5\?/, answerText: (n) => reduced(5 * n[0] + 1 + n[3], 5) },
  { pattern: /^Work out (\d+) 1\/4 \+ (\d+)\/12\./, answerText: (n) => reduced(12 * n[0] + 3 + n[3], 12) },
  { pattern: /^Work out (\d+) 3\/4 − (\d+)\/6\./, answerText: (n) => reduced(12 * n[0] + 9 - 2 * n[3], 12) },
  { pattern: /^Work out (\d+) 2\/3 − (\d+)\/6\./, answerText: (n) => reduced(6 * n[0] + 4 - n[3], 6) },
  { pattern: /^Work out (\d+) 1\/8 \+ (\d+)\/8\./, answerText: (n) => reduced(8 * n[0] + 1 + n[3], 8) },
  { pattern: /^Work out (\d+) 1\/2 − (\d+)\/6\./, answerText: (n) => reduced(6 * n[0] + 3 - n[3], 6) },
  { pattern: /^A baker uses (\d+) 1\/2 kg of flour one day and (\d+) 1\/4 kg/, answerText: (n) => reduced(4 * n[0] + 2 + n[3], 4) },
  { pattern: /^A runner covers (\d+) 1\/2 km in the morning and (\d+) 1\/4 km/, answerText: (n) => reduced(4 * n[0] + 2 + n[3], 4) },
  { pattern: /^A tank holds (\d+) 3\/4 litres and (\d+) 1\/4 litres are poured out\./, answerText: (n) => reduced(4 * n[0] + 3 - n[3], 4) },
  { pattern: /^A ribbon is (\d+) 1\/3 m long and a piece (\d+)\/6 m is cut off\./, answerText: (n) => reduced(6 * n[0] + 2 - n[3], 6) },
  { pattern: /^A jug holds (\d+) 1\/5 litres of juice and a second jug holds (\d+)\/5 litres more\./, answerText: (n) => reduced(5 * n[0] + 1 + n[3], 5) },
  { pattern: /^Remember the mixed-number rule: write (\d+) (\d+)\/5 as an improper fraction\.$/, answerText: (n) => reduced(5 * n[0] + n[1], 5) },
  { pattern: /^Remember the mixed-number rule: write (\d+) (\d+)\/6 as an improper fraction\.$/, answerText: (n) => reduced(6 * n[0] + n[1], 6) },
  { pattern: /^Remember the mixed-number rule: write (\d+) (\d+)\/8 as an improper fraction\.$/, answerText: (n) => reduced(8 * n[0] + n[1], 8) },
  { pattern: /^Remember the mixed-number rule: write (\d+) (\d+)\/9 as an improper fraction\.$/, answerText: (n) => reduced(9 * n[0] + n[1], 9) },
  { pattern: /^Remember the mixed-number rule: write (\d+) (\d+)\/10 as an improper fraction\.$/, answerText: (n) => reduced(10 * n[0] + n[1], 10) },
];

function divisors(n: number): number {
  let count = 0;
  for (let value = 1; value <= n; value += 1) if (n % value === 0) count += 1;
  return count;
}

function primeFactor(n: number): number {
  for (let value = 2; value * value <= n; value += 1) if (n % value === 0) return value;
  return n;
}

const PLACE_VALUE_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^Round (\d+) to the nearest ten\.$/, answer: (n) => Math.round(n[0] / 10) * 10 },
  { pattern: /^Round (\d+) to the nearest hundred\.$/, answer: (n) => Math.round(n[0] / 100) * 100 },
  { pattern: /^Round (\d+) to the nearest thousand\.$/, answer: (n) => Math.round(n[0] / 1000) * 1000 },
  { pattern: /^What is the digit in the tens place of (\d+)\?$/, answer: (n) => Math.floor(n[0] / 10) % 10 },
  { pattern: /^What is the digit in the hundreds place of (\d+)\?$/, answer: (n) => Math.floor(n[0] / 100) % 10 },
  { pattern: /^Work out (\d+) rounded to the nearest ten\.$/, answer: (n) => Math.round(n[0] / 10) * 10 },
  { pattern: /^Work out (\d+) rounded to the nearest hundred\.$/, answer: (n) => Math.round(n[0] / 100) * 100 },
  { pattern: /^Work out (\d+) rounded to the nearest thousand\.$/, answer: (n) => Math.round(n[0] / 1000) * 1000 },
  { pattern: /^Work out the digit in the tens place of (\d+)\.$/, answer: (n) => Math.floor(n[0] / 10) % 10 },
  { pattern: /^Which is larger, (\d+) or (\d+)\?/, answer: (n) => Math.max(n[0], n[1]) },
  { pattern: /^A school has (\d+) pupils\. Round/, answer: (n) => Math.round(n[0] / 100) * 100 },
  { pattern: /^A stadium holds (\d+) people\. Round/, answer: (n) => Math.round(n[0] / 1000) * 1000 },
  { pattern: /^A shop sells (\d+) items in a week\. Round/, answer: (n) => Math.round(n[0] / 10) * 10 },
  { pattern: /^A library holds (\d+) books\. What is the digit in the thousands place\?$/, answer: (n) => Math.floor(n[0] / 1000) % 10 },
  { pattern: /^One town has (\d+) people and another has (\d+) people\./, answer: (n) => Math.max(n[0], n[1]) },
  { pattern: /^Remember the rounding rule: round (\d+) to the nearest ten\.$/, answer: (n) => Math.round(n[0] / 10) * 10 },
  { pattern: /^Remember the rounding rule: round (\d+) to the nearest hundred\.$/, answer: (n) => Math.round(n[0] / 100) * 100 },
  { pattern: /^Remember the rounding rule: round (\d+) to the nearest thousand\.$/, answer: (n) => Math.round(n[0] / 1000) * 1000 },
  { pattern: /^Remember the place-value rule: give the digit in the tens place of (\d+)\.$/, answer: (n) => Math.floor(n[0] / 10) % 10 },
  { pattern: /^Remember the place-value rule: give the digit in the hundreds place of (\d+)\.$/, answer: (n) => Math.floor(n[0] / 100) % 10 },
];

const FACTORS_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^How many factors does (\d+) have\?$/, answer: (n) => divisors(n[0]) },
  { pattern: /^What is the highest common factor of (\d+) and (\d+)\?$/, answer: (n) => gcd(n[0], n[1]) },
  { pattern: /^What is the lowest common multiple of (\d+) and (\d+)\?$/, answer: (n) => (n[0] * n[1]) / gcd(n[0], n[1]) },
  { pattern: /^How many multiples of (\d+) are there from 1 to (\d+)\?$/, answer: (n) => Math.floor(n[n.length - 1] / n[0]) },
  { pattern: /^What is the largest factor of (\d+) that is smaller than \d+\?$/, answer: (n) => n[0] / primeFactor(n[0]) },
  { pattern: /^Work out how many factors (\d+) has\.$/, answer: (n) => divisors(n[0]) },
  { pattern: /^Work out the highest common factor of (\d+) and (\d+)\.$/, answer: (n) => gcd(n[0], n[1]) },
  { pattern: /^Work out the lowest common multiple of (\d+) and (\d+)\.$/, answer: (n) => (n[0] * n[1]) / gcd(n[0], n[1]) },
  { pattern: /^Work out how many multiples of (\d+) lie from 1 to (\d+)\.$/, answer: (n) => Math.floor(n[n.length - 1] / n[0]) },
  { pattern: /^Work out the smallest factor of (\d+) that is greater than one\.$/, answer: (n) => primeFactor(n[0]) },
  { pattern: /^A teacher arranges (\d+) chairs into rows of equal size\./, answer: (n) => divisors(n[0]) },
  { pattern: /^Two ribbons are (\d+) cm and (\d+) cm long\./, answer: (n) => gcd(n[0], n[1]) },
  { pattern: /^Two bells ring every (\d+) minutes and (\d+) minutes\./, answer: (n) => (n[0] * n[1]) / gcd(n[0], n[1]) },
  { pattern: /^A machine stamps (\d+) labels a minute\. How many whole minutes pass before it stamps (\d+) labels\?$/, answer: (n) => n[1] / n[0] },
  { pattern: /^A garden has (\d+) plants to set in equal rows\./, answer: (n) => primeFactor(n[0]) },
  { pattern: /^Remember the factor rule: how many factors does (\d+) have\?$/, answer: (n) => divisors(n[0]) },
  { pattern: /^Remember the common-factor rule: give the highest common factor of (\d+) and (\d+)\.$/, answer: (n) => gcd(n[0], n[1]) },
  { pattern: /^Remember the common-multiple rule: give the lowest common multiple of (\d+) and (\d+)\.$/, answer: (n) => (n[0] * n[1]) / gcd(n[0], n[1]) },
  { pattern: /^Remember the multiple rule: how many multiples of (\d+) are there up to (\d+)\?$/, answer: (n) => Math.floor(n[1] / n[0]) },
  { pattern: /^Remember the factor rule: give the smallest factor of (\d+) above one\.$/, answer: (n) => primeFactor(n[0]) },
];

/** Time prompts print the hour first and the minutes past that hour second. */
const TIME_CHECKS: readonly FamilyCheck[] = [
  { pattern: /^How many minutes are there in \d+ hours? \d+ minutes\?$/, answer: (n) => 60 * n[0] + n[1] },
  { pattern: /^Write \d+:\d+ in the afternoon on the twenty-four hour clock\.$/, answer: (n) => (n[0] + 12) * 100 + n[1] },
  { pattern: /^A bus leaves at \d+:\d+ and the next bus leaves 15 minutes later\./, answer: (n) => n[1] + 15 },
  { pattern: /^A film starts at \d+:\d+ and lasts 20 minutes\./, answer: (n) => n[1] + 20 },
  { pattern: /^A clock shows (\d+) minutes past \d+ o'clock\. How many minutes are there until the next hour\?$/, answer: (n) => 60 - n[0] },
  { pattern: /^Work out how many minutes there are in \d+ hour/, answer: (n) => 60 * n[0] + n[1] },
  { pattern: /^Work out the time \d+:\d+ in the afternoon on the twenty-four hour clock\.$/, answer: (n) => (n[0] + 12) * 100 + n[1] },
  { pattern: /^Work out how many minutes are left in the hour when the time is \d+:\d+\.$/, answer: (n) => 60 - n[1] },
  { pattern: /^Work out how many minutes past \d+ o'clock it is at \d+:\d+\.$/, answer: (n) => n[n.length - 1] },
  { pattern: /^Work out how many minutes past \d+ o'clock a clock reading \d+:\d+ shows\.$/, answer: (n) => n[n.length - 1] },
  { pattern: /^A train leaves at \d+:\d+ and the journey takes 35 minutes\./, answer: (n) => n[1] + 35 },
  { pattern: /^A shop opens at \d+:\d+ in the afternoon\. Write the opening time on the twenty-four hour clock\.$/, answer: (n) => (n[0] + 12) * 100 + n[1] },
  { pattern: /^A lesson lasts \d+ hour/, answer: (n) => 60 * n[0] + n[1] },
  { pattern: /^A film ends when the clock shows \d+:\d+\./, answer: (n) => 60 - n[1] },
  { pattern: /^A bell rings at (\d+) minutes past \d+ o'clock\. How many minutes is that in quarter hours\?$/, answer: (n) => n[0] / 5 },
  { pattern: /^Remember the time rule: how many minutes are there in \d+ hour/, answer: (n) => 60 * n[0] + n[1] },
  { pattern: /^Remember the clock rule: write \d+:\d+ in the afternoon on the twenty-four hour clock\.$/, answer: (n) => (n[0] + 12) * 100 + n[1] },
  { pattern: /^Remember the clock rule: at \d+:\d+, how many minutes remain until the next hour\?$/, answer: (n) => 60 - n[1] },
  { pattern: /^Remember the clock rule: at \d+:\d+, how many minutes past the hour is it\?$/, answer: (n) => n[n.length - 1] },
  { pattern: /^Remember the clock rule: how many minutes are in a quarter of an hour after \d+:\d+\?$/, answer: () => 15 },
];

describe('the P5 draft mathematics holds up under an independent check', () => {
  const topics: Array<[string, readonly FamilyCheck[]]> = [
    ['sg-math-p5-ops-order', ORDER_OF_OPERATIONS_CHECKS],
    ['sg-math-p5-percentage', PERCENTAGE_CHECKS],
    ['sg-math-p5-triangle-area', TRIANGLE_AREA_CHECKS],
    ['sg-math-p5-decimal-shift', DECIMAL_SHIFT_CHECKS],
    ['sg-math-p5-angle-relations', ANGLE_RELATIONS_CHECKS],
    ['sg-math-p5-rate', RATE_CHECKS],
    ['sg-math-p5-fraction-multiply', FRACTION_MULTIPLY_CHECKS],
    ['sg-math-p5-volume-formula', VOLUME_FORMULA_CHECKS],
    ['sg-math-p5-triangle-properties', TRIANGLE_PROPERTIES_CHECKS],
    ['sg-math-p5-10m', PLACE_VALUE_TENS_CHECKS],
    ['sg-math-p5-quad-properties', QUAD_PROPERTIES_CHECKS],
    ['sg-math-p5-percent-quantity', PERCENT_QUANTITY_CHECKS],
    ['sg-math-p5-decimal-units', DECIMAL_UNITS_CHECKS],
    ['sg-math-p5-volume', VOLUME_UNITS_CHECKS],
    ['sg-math-p5-fraction-division', FRACTION_DIVISION_CHECKS],
    ['sg-math-p5-fraction-addsub-mixed', FRACTION_ADDSUB_MIXED_CHECKS],
    ['sg-math-p5f-place', PLACE_VALUE_CHECKS],
    ['sg-math-p5f-factors', FACTORS_CHECKS],
    ['sg-math-p5f-time', TIME_CHECKS],
  ];

  it('uses one recognisable prompt family per archetype, forty questions each', () => {
    for (const [topicId, checks] of topics) {
      const drafts = draftsByTopic.get(topicId) as DraftQuestion[];
      assert.equal(checks.length, 20, topicId + ' should document twenty families');
      for (const check of checks) {
        const matches = drafts.filter((draft) => check.pattern.test(draft.prompt));
        assert.equal(matches.length, 40, topicId + ' family ' + check.pattern + ' matched ' + matches.length + ' drafts');
      }
    }
  });

  it('matches every stored answer to the arithmetic a reviewer would do', () => {
    for (const [topicId, checks] of topics) {
      for (const draft of draftsByTopic.get(topicId) as DraftQuestion[]) checkFamily(draft, checks);
    }
  });

  it('states the answer inside the worked solution so a reviewer can audit it', () => {
    for (const draft of allDrafts) {
      assert.ok(draft.workedSolution.includes(draft.answer), draft.questionId + ' solution omits the answer: ' + draft.workedSolution);
    }
  });
});
