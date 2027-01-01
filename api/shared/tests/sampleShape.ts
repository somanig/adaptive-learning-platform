import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Loads one sample event from the samples folder next to the tests.
export function loadEventSample(name: string): unknown {
  const path = join(process.cwd(), 'api', 'shared', 'tests', 'samples', `${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Checks the shape only: same keys at every level and same JSON value types.
export function assertSameShape(actual: unknown, sample: unknown, path = '$'): void {
  if (Array.isArray(sample)) {
    assert.ok(Array.isArray(actual), `${path}: expected an array`);
    return;
  }
  if (isRecord(sample)) {
    assert.ok(isRecord(actual), `${path}: expected an object`);
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(sample).sort(), `${path}: keys differ`);
    for (const key of Object.keys(sample)) {
      assertSameShape(actual[key], sample[key], `${path}.${key}`);
    }
    return;
  }
  if (sample === null) {
    assert.equal(actual, null, `${path}: expected null`);
    return;
  }
  assert.equal(typeof actual, typeof sample, `${path}: type differs`);
}
