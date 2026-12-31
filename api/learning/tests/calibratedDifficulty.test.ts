import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseAdaptiveDifficulty, difficultyBandForLevel } from '../calibratedDifficulty';
test('adaptive difficulty stays at the observed level until at least three scored responses exist', () => {
  assert.equal(chooseAdaptiveDifficulty([{ outcome: 'correct', difficulty: 3 }]), 3);
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'correct', difficulty: 4 },
    { outcome: 'incorrect', difficulty: 3 },
  ]), 4);
});
test('four or five recent correct responses move the next target up by one level', () => {
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'correct', difficulty: 4 },
    { outcome: 'correct', difficulty: 4 },
    { outcome: 'correct', difficulty: 3 },
    { outcome: 'correct', difficulty: 3 },
    { outcome: 'incorrect', difficulty: 3 },
  ]), 5);
});
test('two or fewer recent correct responses move the next target down by one level', () => {
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'incorrect', difficulty: 6 },
    { outcome: 'correct', difficulty: 6 },
    { outcome: 'incorrect', difficulty: 5 },
    { outcome: 'incorrect', difficulty: 5 },
    { outcome: 'correct', difficulty: 5 },
  ]), 5);
});
test('mixed evidence keeps the current difficulty and skips do not count as incorrect', () => {
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'skipped', difficulty: 8 },
    { outcome: 'correct', difficulty: 5 },
    { outcome: 'incorrect', difficulty: 5 },
    { outcome: 'correct', difficulty: 4 },
  ]), 5);
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'skipped', difficulty: 8 },
    { outcome: 'skipped', difficulty: 7 },
  ]), 1);
});
test('difficulty calibration stays inside the supported internal 1–10 range', () => {
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'correct', difficulty: 10 },
    { outcome: 'correct', difficulty: 9 },
    { outcome: 'correct', difficulty: 9 },
  ]), 10);
  assert.equal(chooseAdaptiveDifficulty([
    { outcome: 'incorrect', difficulty: 1 },
    { outcome: 'incorrect', difficulty: 2 },
    { outcome: 'incorrect', difficulty: 2 },
  ]), 1);
});
