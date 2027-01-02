import { describe, expect, it } from 'vitest';
import { chooseNextObjective, type ObjectiveEvidence } from '../worker/adaptiveNext';

const NOW = '2027-01-01T09:00:00.000Z';

function evidence(overrides: Partial<ObjectiveEvidence> & { curriculumId: string }): ObjectiveEvidence {
  return {
    subject: 'mathematics',
    topic: 'Fractions',
    code: 'P4-NA-FRAC-1-01',
    title: 'add fractions with the same denominator',
    attempts: 0,
    correct: 0,
    lastAttemptAt: null,
    masteryState: null,
    nextReviewAt: null,
    ...overrides,
  };
}

describe('adaptive next objective rules', () => {
  it('returns nothing when the curriculum has no rows for the level', () => {
    expect(chooseNextObjective([], NOW)).toBeNull();
  });

  it('picks the earliest due review before anything else', () => {
    const pick = chooseNextObjective([
      evidence({ curriculumId: 'c1', attempts: 1, correct: 0, nextReviewAt: '2027-01-03T00:00:00.000Z' }),
      evidence({ curriculumId: 'c2', attempts: 4, correct: 4, nextReviewAt: '2026-12-30T00:00:00.000Z', code: 'P4-NA-FRAC-1-02' }),
    ], NOW);

    expect(pick?.curriculumId).toBe('c2');
    expect(pick?.ruleId).toBe('revisit_due');
    expect(pick?.parentReason).toContain('review');
    expect(pick?.reason).toMatch(/another look/i);
  });

  it('does not call a review due when the review date is still ahead', () => {
    const pick = chooseNextObjective([
      evidence({ curriculumId: 'c1', attempts: 2, correct: 2, nextReviewAt: '2027-02-01T00:00:00.000Z' }),
      evidence({ curriculumId: 'c2', code: 'P4-NA-FRAC-1-02' }),
    ], NOW);

    expect(pick?.ruleId).toBe('new_objective');
    expect(pick?.curriculumId).toBe('c2');
  });

  it('returns to the objective with the weakest recent accuracy before new work', () => {
    const pick = chooseNextObjective([
      evidence({ curriculumId: 'c1', attempts: 4, correct: 3, code: 'P4-NA-FRAC-1-01' }),
      evidence({ curriculumId: 'c2', attempts: 3, correct: 1, code: 'P4-NA-FRAC-1-02' }),
      evidence({ curriculumId: 'c3', code: 'P4-NA-FRAC-1-03' }),
    ], NOW);

    expect(pick?.curriculumId).toBe('c2');
    expect(pick?.ruleId).toBe('needs_work');
    expect(pick?.reason).toBe("Let's try Fractions again. You got 1 of 3 right last time.");
  });

  it('moves to the next unseen objective in curriculum order when practice is going well', () => {
    const pick = chooseNextObjective([
      evidence({ curriculumId: 'c1', attempts: 5, correct: 5, code: 'P4-NA-FRAC-1-01', lastAttemptAt: '2026-12-31T10:00:00.000Z' }),
      evidence({ curriculumId: 'c3', code: 'P4-NA-FRAC-1-03', topic: 'Decimals' }),
      evidence({ curriculumId: 'c2', code: 'P4-NA-FRAC-1-02' }),
    ], NOW);

    expect(pick?.curriculumId).toBe('c2');
    expect(pick?.ruleId).toBe('new_objective');
    expect(pick?.reason).toContain('Something new today');
  });

  it('keeps a secure objective fresh when every objective has evidence', () => {
    const pick = chooseNextObjective([
      evidence({ curriculumId: 'c1', attempts: 5, correct: 5, lastAttemptAt: '2026-12-20T10:00:00.000Z', code: 'P4-NA-FRAC-1-01' }),
      evidence({ curriculumId: 'c2', attempts: 4, correct: 4, lastAttemptAt: '2026-12-31T10:00:00.000Z', code: 'P4-NA-FRAC-1-02' }),
    ], NOW);

    expect(pick?.curriculumId).toBe('c1');
    expect(pick?.ruleId).toBe('keep_strong');
    expect(pick?.reason).toContain('Keep Fractions strong');
  });

  it('uses the engine label for the chosen objective and never ranks the child', () => {
    const pick = chooseNextObjective([
      evidence({ curriculumId: 'c1', attempts: 2, correct: 1, masteryState: 'developing_with_support' }),
    ], NOW);

    expect(pick?.masteryLabel).toBeTruthy();
    const text = `${pick?.reason} ${pick?.parentReason} ${pick?.masteryLabel}`.toLowerCase();
    for (const banned of ['weak', 'slow', 'behind', 'below', 'struggling', 'rank', 'percentile']) {
      expect(text).not.toContain(banned);
    }
  });
});
