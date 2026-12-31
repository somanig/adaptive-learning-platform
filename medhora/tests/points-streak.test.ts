import { describe, expect, it } from 'vitest';
import { computeDailyStreak, computePoints, toSingaporeDate } from '../worker/pointsStreak';

describe('points calculation', () => {
  it('awards 10 for correct, 4 for incorrect, 0 for skipped, and counts each id once', () => {
    const points = computePoints([
      { id: 'a1', outcome: 'correct', created_at: '2026-12-31 01:00:00' },
      { id: 'a1', outcome: 'correct', created_at: '2026-12-31 01:00:00' }, // duplicate
      { id: 'a2', outcome: 'incorrect', created_at: '2026-12-31 01:05:00' },
      { id: 'a3', outcome: 'skipped', created_at: '2026-12-31 01:10:00' },
    ]);
    expect(points).toBe(14);
  });

  it('returns 0 when there are no answers', () => {
    expect(computePoints([])).toBe(0);
  });
});

describe('daily streak calculation in Singapore time', () => {
  // 2026-12-31T12:00:00+08:00 == 2026-12-31T04:00:00Z
  const now = new Date('2026-12-31T04:00:00Z');

  it('returns 0 when there are no answers', () => {
    expect(computeDailyStreak([], now)).toBe(0);
  });

  it('counts consecutive days ending today in SGT', () => {
    const streak = computeDailyStreak(
      [
        { id: '1', outcome: 'correct', created_at: '2026-12-31 01:00:00' }, // 09:00 SGT Dec 31
        { id: '2', outcome: 'incorrect', created_at: '2026-12-30 16:30:00' }, // 00:30 SGT Dec 31
        { id: '3', outcome: 'correct', created_at: '2026-12-30 02:00:00' }, // 10:00 SGT Dec 30
        { id: '4', outcome: 'correct', created_at: '2026-12-29 02:00:00' }, // 10:00 SGT Dec 29
      ],
      now,
    );
    expect(streak).toBe(3);
  });

  it('counts consecutive days ending yesterday in SGT', () => {
    const streak = computeDailyStreak(
      [
        { id: '1', outcome: 'correct', created_at: '2026-12-30 02:00:00' }, // Dec 30 SGT
        { id: '2', outcome: 'correct', created_at: '2026-12-29 02:00:00' }, // Dec 29 SGT
      ],
      now,
    );
    expect(streak).toBe(2);
  });

  it('breaks the streak on a full-day gap', () => {
    const streak = computeDailyStreak(
      [
        { id: '1', outcome: 'correct', created_at: '2026-12-31 01:00:00' }, // Dec 31 SGT
        // Dec 30 SGT missing
        { id: '2', outcome: 'correct', created_at: '2026-12-29 02:00:00' }, // Dec 29 SGT
      ],
      now,
    );
    expect(streak).toBe(1);
  });

  it('converts UTC timestamps to Singapore dates', () => {
    expect(toSingaporeDate('2026-12-30 16:00:00')).toBe('2026-12-31');
    expect(toSingaporeDate('2026-12-30 15:59:59')).toBe('2026-12-30');
  });
});
