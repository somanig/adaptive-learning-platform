import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Loads a recorded reply sample from the samples folder next to the tests.
export function loadReplySample(routeId: string): unknown {
  const path = join(process.cwd(), 'api', 'worker', 'tests', 'samples', `${routeId}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Compares a live reply with a recorded sample: same keys at every level,
// same JSON types, same array element shape.
export function assertSameShape(actual: unknown, sample: unknown, path = '$'): void {
  if (Array.isArray(sample)) {
    assert.ok(Array.isArray(actual), `${path}: expected an array`);
    if (sample.length > 0) {
      for (let index = 0; index < actual.length; index += 1) {
        assertSameShape(actual[index], sample[0], `${path}[${index}]`);
      }
    }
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
  if (typeof sample === 'number') {
    assert.equal(typeof actual, 'number', `${path}: expected a number`);
    return;
  }
  assert.equal(typeof actual, typeof sample, `${path}: type differs`);
}
