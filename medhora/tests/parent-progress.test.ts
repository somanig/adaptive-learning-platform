import { describe, expect, it } from 'vitest';
import type { ChildLearningSummary } from '../src/lib/guardianApi';
import {
  evidenceStatus,
  formatPercent,
  nextPractice,
  subjectCards,
  subjectSummaries,
  summaryNarrative,
  toEvidenceTopics,
  weeklyTrend,
} from '../src/lib/parentProgress';

function summary(overrides: Partial<ChildLearningSummary> = {}): ChildLearningSummary {
  return {
    attempts: 0,
    correct: 0,
    incorrect: 0,
    topicsPractised: 0,
    lastActive: null,
    activityDaysLast7: 0,
    activityDaysLast28: 0,
    activityByDay: [],
    weeklyActivity: [],
    subjectBreakdown: [],
    topicBreakdown: [],
    recentActivity: [],
    loginHistory: [],
    topicWindowDays: 30,
    ...overrides,
  };
}

describe('parent progress evidence rules', () => {
  it('marks fewer than three scored answers as insufficient', () => {
    expect(evidenceStatus({ attempts: 2, correct: 2, incorrect: 0, activeDays: 2 })).toBe('insufficient');
  });

  it('marks a topic as building once there are three scored answers', () => {
    expect(evidenceStatus({ attempts: 3, correct: 2, incorrect: 1, activeDays: 1 })).toBe('building');
  });

  it('marks a topic as needing support when incorrect answers outnumber correct answers', () => {
    expect(evidenceStatus({ attempts: 3, correct: 0, incorrect: 3, activeDays: 1 })).toBe('needs_support');
  });

  it('needs repeated days and at least five answers before calling evidence clear', () => {
    expect(evidenceStatus({ attempts: 6, correct: 5, incorrect: 1, activeDays: 1 })).toBe('building');
    expect(evidenceStatus({ attempts: 6, correct: 5, incorrect: 1, activeDays: 2 })).toBe('demonstrated');
  });

  it('never calls a single answer clear evidence', () => {
    expect(evidenceStatus({ attempts: 1, correct: 1, incorrect: 0, activeDays: 1 })).toBe('insufficient');
  });
});

describe('parent progress summaries', () => {
  it('groups topics by subject and counts evidence states', () => {
    const topics = toEvidenceTopics(summary({
      topicBreakdown: [
        { subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 6, correct: 5, incorrect: 1, accuracy: 83, activeDays: 2, lastAttemptAt: '2026-12-31 10:00:00' },
        { subject: 'mathematics', strand: 'Number', topic: 'Decimals', attempts: 3, correct: 0, incorrect: 3, accuracy: 0, activeDays: 1, lastAttemptAt: '2026-12-30 10:00:00' },
      ],
    }));
    const [maths] = subjectSummaries(topics);
    expect(maths).toMatchObject({
      subject: 'mathematics',
      label: 'Mathematics',
      attempts: 9,
      topics: 2,
      demonstrated: 1,
      needsSupport: 1,
      accuracy: 56,
    });
  });

  it('uses the server subject totals even when a topic is outside the evidence list', () => {
    const data = summary({
      subjectBreakdown: [
        { subject: 'mathematics', attempts: 60, correct: 45, incorrect: 15, topicsPractised: 12, accuracy: 75, lastAttemptAt: '2026-12-31 10:00:00' },
      ],
      topicBreakdown: [
        { subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 6, correct: 5, incorrect: 1, accuracy: 83, activeDays: 2, lastAttemptAt: '2026-12-31 10:00:00' },
      ],
    });
    const [maths] = subjectCards(data, toEvidenceTopics(data));
    expect(maths).toMatchObject({
      subject: 'mathematics',
      attempts: 60,
      topics: 12,
      accuracy: 75,
      demonstrated: 1,
    });
  });

  it('puts support topics before building and clear topics when suggesting next practice', () => {
    const topics = toEvidenceTopics(summary({
      topicBreakdown: [
        { subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 6, correct: 5, incorrect: 1, accuracy: 83, activeDays: 2, lastAttemptAt: '2026-12-31 10:00:00' },
        { subject: 'mathematics', strand: 'Number', topic: 'Decimals', attempts: 3, correct: 0, incorrect: 3, accuracy: 0, activeDays: 1, lastAttemptAt: '2026-12-30 10:00:00' },
        { subject: 'mathematics', strand: 'Number', topic: 'Ratio', attempts: 3, correct: 2, incorrect: 1, accuracy: 67, activeDays: 1, lastAttemptAt: '2026-12-29 10:00:00' },
      ],
    }));
    const suggestions = nextPractice(topics);
    expect(suggestions[0]).toMatchObject({ topic: 'Decimals', status: 'needs_support' });
    expect(suggestions[1]).toMatchObject({ topic: 'Ratio', status: 'building' });
    expect(suggestions[2]).toMatchObject({ topic: 'Fractions', status: 'demonstrated' });
    expect(suggestions[0]?.sentence).toContain('worked example');
  });

  it('describes weekly direction without inventing activity', () => {
    expect(weeklyTrend([]).direction).toBe('none');
    expect(weeklyTrend([
      { start: '2026-12-01', label: 'Last week', attempts: 2, activeDays: 1 },
      { start: '2026-12-08', label: 'This week', attempts: 5, activeDays: 2 },
    ])).toMatchObject({ direction: 'more', thisWeek: 5, lastWeek: 2 });
    expect(weeklyTrend([
      { start: '2026-12-01', label: 'Last week', attempts: 5, activeDays: 2 },
      { start: '2026-12-08', label: 'This week', attempts: 2, activeDays: 1 },
    ]).direction).toBe('less');
    expect(weeklyTrend([
      { start: '2026-12-01', label: 'Last week', attempts: 0, activeDays: 0 },
      { start: '2026-12-08', label: 'This week', attempts: 2, activeDays: 1 },
    ]).direction).toBe('starting');
  });

  it('states when evidence is insufficient instead of guessing', () => {
    const data = summary({
      attempts: 2,
      topicBreakdown: [
        { subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 2, correct: 2, incorrect: 0, accuracy: 100, activeDays: 1, lastAttemptAt: '2026-12-31 10:00:00' },
      ],
    });
    const narrative = summaryNarrative(data, toEvidenceTopics(data));
    expect(narrative).toContain('1 topic needs more evidence');
    expect(narrative).not.toMatch(/mastered|weak|behind|slow/i);
    expect(formatPercent(null)).toBe('Not enough evidence yet');
  });
});
