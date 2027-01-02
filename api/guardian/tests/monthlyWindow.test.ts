import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GuardianError } from '../errors';
import { monthKeyOf, resolveMonthWindow } from '../monthlyWindow';

describe('guardian monthly window', () => {
  it('resolves an explicit month to Singapore boundaries', () => {
    const window = resolveMonthWindow('2027-01', new Date('2027-03-05T00:00:00.000Z'));
    assert.equal(window.key, '2027-01');
    assert.equal(window.label, 'January 2027');
    assert.equal(window.fromIso, '2026-12-31T16:00:00.000Z');
    assert.equal(window.untilIso, '2027-01-31T16:00:00.000Z');
  });

  it('defaults to the Singapore month of the reference date', () => {
    // 17:00 UTC on 31 December is already 1 January in Singapore.
    const window = resolveMonthWindow(undefined, new Date('2026-12-31T17:00:00.000Z'));
    assert.equal(window.key, '2027-01');
    assert.equal(window.label, 'January 2027');
  });

  it('labels the end of a leap February correctly', () => {
    const window = resolveMonthWindow('2028-02', new Date('2028-06-01T00:00:00.000Z'));
    assert.equal(window.fromIso, '2028-01-31T16:00:00.000Z');
    assert.equal(window.untilIso, '2028-02-29T16:00:00.000Z');
  });

  it('reads a timestamp in Singapore time', () => {
    assert.equal(monthKeyOf('2026-12-31T15:59:59.000Z'), '2026-12');
    assert.equal(monthKeyOf('2026-12-31T16:00:00.000Z'), '2027-01');
    assert.equal(monthKeyOf('not a date'), null);
  });

  it('refuses a month it cannot read instead of guessing', () => {
    const now = new Date('2027-03-05T00:00:00.000Z');
    for (const bad of ['2027-13', '2027-1', 'January 2027', '2027-00', 202701, {}, ['2027-01']]) {
      assert.throws(
        () => resolveMonthWindow(bad, now),
        (error: unknown) => error instanceof GuardianError && error.code === 'invalid_input',
      );
    }
  });

  it('refuses a reference date that is not a real date', () => {
    assert.throws(
      () => resolveMonthWindow('2027-01', new Date('nope')),
      (error: unknown) => error instanceof GuardianError && error.code === 'invalid_input',
    );
  });
});
