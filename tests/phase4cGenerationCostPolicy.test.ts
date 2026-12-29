import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateGenerationBudget } from '../server/services/questionGenerationCostPolicy';
import { BULK_GENERATION_LIMITS } from '../server/services/questionGenerationBatch';

test('reserves one request per planned item within the daily budget', () => {
  const dailyLimit = BULK_GENERATION_LIMITS.maxItemsPerUtcDay;
  const usedRequests = Math.max(0, dailyLimit - 5);
  assert.deepEqual(calculateGenerationBudget(usedRequests, 10), {
    dailyLimit, usedRequests, remainingRequests: 5, reservableRequests: 5, exhausted: false,
  });
});

test('daily generation budget is exhausted at the cap and never becomes negative', () => {
  const dailyLimit = BULK_GENERATION_LIMITS.maxItemsPerUtcDay;
  assert.deepEqual(calculateGenerationBudget(dailyLimit, 10), {
    dailyLimit, usedRequests: dailyLimit, remainingRequests: 0, reservableRequests: 0, exhausted: true,
  });
  assert.equal(calculateGenerationBudget(dailyLimit + 15, 3).remainingRequests, 0);
});

test('invalid or negative usage inputs are handled conservatively', () => {
  assert.equal(calculateGenerationBudget(-3, 4).reservableRequests, 4);
  assert.equal(calculateGenerationBudget(Number.NaN, Number.NaN).reservableRequests, 0);
});
