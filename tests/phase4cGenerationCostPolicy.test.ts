import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateGenerationBudget } from '../server/services/questionGenerationCostPolicy';

test('reserves one request per planned item within the daily budget', () => {
  assert.deepEqual(calculateGenerationBudget(20, 10), {
    dailyLimit: 25, usedRequests: 20, remainingRequests: 5, reservableRequests: 5, exhausted: false,
  });
});

test('daily generation budget is exhausted at the cap and never becomes negative', () => {
  assert.deepEqual(calculateGenerationBudget(25, 10), {
    dailyLimit: 25, usedRequests: 25, remainingRequests: 0, reservableRequests: 0, exhausted: true,
  });
  assert.equal(calculateGenerationBudget(40, 3).remainingRequests, 0);
});

test('invalid or negative usage inputs are handled conservatively', () => {
  assert.equal(calculateGenerationBudget(-3, 4).reservableRequests, 4);
  assert.equal(calculateGenerationBudget(Number.NaN, Number.NaN).reservableRequests, 0);
});
