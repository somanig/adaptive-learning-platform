import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG } from '../src/data/mathTopicCatalog';
import { normalizeStudentFacingPrompt } from '../src/lib/questionBankPrompt';
import {
  P5_PURPOSES, P5_TOPIC_AUTHORS, PER_PURPOSE, buildP5Batches,
} from '../scripts/draft-p5-topics';

const DRAFT_ROOT = join(process.cwd(), 'content', 'drafts', 'question-bank');

interface DraftQuestion {
  questionId: string; microTopicId: string; grade: string; pathway: string; officialTopicId?: string;
  purpose: string; prompt: string; answer: string; workedSolution: string;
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
  it('authors three P5 Standard topics, 800 drafts each', () => {
    assert.deepEqual(Object.keys(P5_TOPIC_AUTHORS).sort(), [
      'sg-math-p5-ops-order', 'sg-math-p5-percentage', 'sg-math-p5-triangle-area',
    ]);
    for (const [topicId, drafts] of draftsByTopic) {
      assert.equal(drafts.length, 800, topicId + ' should hold 800 drafts');
    }
    assert.equal(allDrafts.length, 2400);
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

  it('maps every draft to a P5 Standard topic in the official catalog', () => {
    const catalog = new Map(SINGAPORE_PRIMARY_MATH_TOPIC_CATALOG.map((topic) => [topic.id, topic]));
    for (const draft of allDrafts) {
      const topic = catalog.get(draft.microTopicId);
      assert.ok(topic, 'unknown micro topic ' + draft.microTopicId);
      assert.equal(draft.grade, 'P5');
      assert.equal(draft.pathway, 'Standard');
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
type FamilyCheck = { pattern: RegExp; answer: (numbers: number[], percent?: number) => number };

function checkFamily(draft: DraftQuestion, checks: readonly FamilyCheck[]) {
  const matched = checks.filter((check) => check.pattern.test(draft.prompt));
  assert.equal(matched.length, 1, draft.questionId + ' matched ' + matched.length + ' families: ' + draft.prompt);
  const numbers = (draft.prompt.replace(/(\d+)%/g, '').match(/\d+/g) ?? []).map(Number);
  const percent = draft.prompt.match(/(\d+)%/);
  const expected = matched[0].answer(numbers, percent ? Number(percent[1]) : undefined);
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

describe('the P5 draft mathematics holds up under an independent check', () => {
  const topics: Array<[string, readonly FamilyCheck[]]> = [
    ['sg-math-p5-ops-order', ORDER_OF_OPERATIONS_CHECKS],
    ['sg-math-p5-percentage', PERCENTAGE_CHECKS],
    ['sg-math-p5-triangle-area', TRIANGLE_AREA_CHECKS],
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
