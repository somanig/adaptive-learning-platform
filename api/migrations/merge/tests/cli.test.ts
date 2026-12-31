import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../cli';
import { isMergeError } from '../errors';

test('cli defaults to a dry run', () => {
  const args = parseArgs([]);
  assert.equal(args.apply, false);
  assert.equal(args.batchSize, 500);
});

test('cli needs the explicit --apply flag to write', () => {
  const args = parseArgs(['--apply', '--batch-size', '25']);
  assert.equal(args.apply, true);
  assert.equal(args.batchSize, 25);
  assert.equal(parseArgs(['--batch-size=10']).batchSize, 10);
});

test('cli refuses unknown flags and bad batch sizes', () => {
  assert.throws(
    () => parseArgs(['--execute']),
    (error: unknown) => isMergeError(error) && error.code === 'invalid_input',
  );
  assert.throws(
    () => parseArgs(['--batch-size', '0']),
    (error: unknown) => isMergeError(error) && error.code === 'invalid_input',
  );
});
