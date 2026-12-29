import test from 'node:test';
import assert from 'node:assert/strict';
import { fixP1PromptGrammar } from '../scripts/fix-p1-duplicate-repair-grammar';

test('singularizes one counted object and fixes verb agreement', () => {
  assert.equal(
    fixP1PromptGrammar('At the school fair, 1 objects are joined with 10 more. Find the total.'),
    'At the school fair, 1 object is joined with 10 more. Find the total.',
  );
});

test('singularizes one object in multiplication contexts', () => {
  assert.equal(
    fixP1PromptGrammar('A classroom sets out 2 trays with 1 pencils on each tray. How many pencils are there altogether?'),
    'A classroom sets out 2 trays with 1 pencil on each tray. How many pencils are there altogether?',
  );
});

test('fixes remaining-count agreement', () => {
  assert.equal(
    fixP1PromptGrammar('There are 10 counters. 1 counters remain after some are taken away. How many were removed?'),
    'There are 10 counters. 1 counter remains after some are taken away. How many were removed?',
  );
});

test('formats mixed plural and singular number lists', () => {
  assert.equal(
    fixP1PromptGrammar('A class collects 18, 1 and 1 cards. How many cards are collected?'),
    'A class collects 18 cards, 1 card and 1 card. How many cards are collected?',
  );
  assert.equal(
    fixP1PromptGrammar('Two trays contain 2 and 1 tokens. What is the combined total?'),
    'Two trays contain 2 tokens and 1 token. What is the combined total?',
  );
});

test('is idempotent', () => {
  const once = fixP1PromptGrammar('There are 2 bags with 1 marbles in each bag.');
  assert.equal(fixP1PromptGrammar(once), once);
});
