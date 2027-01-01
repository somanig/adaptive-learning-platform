import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ParentProgress from '../src/components/ParentProgress';
import type { ChildLearningSummary } from '../src/lib/guardianApi';

function summary(overrides: Partial<ChildLearningSummary> = {}): ChildLearningSummary {
  return {
    attempts: 11,
    correct: 7,
    incorrect: 4,
    topicsPractised: 3,
    lastActive: '2026-12-31 10:00:00',
    activityDaysLast7: 3,
    activityDaysLast28: 5,
    activityByDay: [
      { day: '2026-12-29', attempts: 2 },
      { day: '2026-12-30', attempts: 3 },
      { day: '2026-12-31', attempts: 1 },
    ],
    weeklyActivity: [
      { start: '2026-12-04', label: '3 weeks ago', attempts: 2, activeDays: 1 },
      { start: '2026-12-11', label: '2 weeks ago', attempts: 3, activeDays: 2 },
      { start: '2026-12-18', label: 'Last week', attempts: 1, activeDays: 1 },
      { start: '2026-12-25', label: 'This week', attempts: 5, activeDays: 3 },
    ],
    subjectBreakdown: [],
    topicBreakdown: [
      { subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 6, correct: 5, incorrect: 1, accuracy: 83, activeDays: 2, lastAttemptAt: '2026-12-31 10:00:00' },
      { subject: 'mathematics', strand: 'Number', topic: 'Decimals', attempts: 3, correct: 0, incorrect: 3, accuracy: 0, activeDays: 1, lastAttemptAt: '2026-12-30 10:00:00' },
      { subject: 'mathematics', strand: 'Number', topic: 'Ratio', attempts: 2, correct: 2, incorrect: 0, accuracy: 100, activeDays: 1, lastAttemptAt: '2026-12-29 10:00:00' },
    ],
    recentActivity: [
      { attemptId: 'attempt-1', subject: 'mathematics', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' },
      { attemptId: 'attempt-2', subject: 'mathematics', topic: 'Decimals', outcome: 'incorrect', createdAt: '2026-12-30 10:00:00' },
    ],
    loginHistory: ['2026-12-31 09:00:00'],
    topicWindowDays: 30,
    ...overrides,
  };
}

describe('ParentProgress parent screen', () => {
  it('shows subject progress, evidence labels, next practice and recent history', () => {
    render(<ParentProgress summary={summary()} learnerName="Synthetic Child" />);

    expect(screen.getByRole('heading', { name: 'Progress from saved practice' })).toBeInTheDocument();
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Topic understanding evidence')).toBeInTheDocument();
    expect(screen.getAllByText('Fractions').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Decimals').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ratio').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Clear evidence').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Needs support').length).toBeGreaterThan(0);
    expect(screen.getAllByText('More evidence needed').length).toBeGreaterThan(0);
    expect(screen.getByText(/Clear evidence:/)).toBeInTheDocument();
    expect(screen.getByText(/Needs support:/)).toBeInTheDocument();
    expect(screen.getByText('What to practise next')).toBeInTheDocument();
    expect(screen.getByText('Recent learning activity')).toBeInTheDocument();
    expect(screen.getAllByText('83% correct').length).toBeGreaterThan(0);
  });

  it('moves between sections with the keyboard and shows weekly and sign-in panels', () => {
    render(<ParentProgress summary={summary()} learnerName="Synthetic Child" />);

    const progressTab = screen.getByRole('tab', { name: 'Progress' });
    progressTab.focus();
    fireEvent.keyDown(progressTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Strengths' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Topics showing encouraging evidence' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Needs practice' }));
    expect(screen.getByText('Topics worth revisiting')).toBeInTheDocument();
    expect(screen.getAllByText('Decimals').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Weekly activity' }));
    expect(screen.getByText('More practice than last week')).toBeInTheDocument();
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Login history' }));
    expect(screen.getByText('Recent sign-in activity')).toBeInTheDocument();
  });

  it('says when there is not enough evidence for a strength', () => {
    render(<ParentProgress summary={summary({
      topicBreakdown: [
        { subject: 'mathematics', strand: 'Number', topic: 'Fractions', attempts: 2, correct: 2, incorrect: 0, accuracy: 100, activeDays: 1, lastAttemptAt: '2026-12-31 10:00:00' },
      ],
    })} learnerName="Synthetic Child" />);

    fireEvent.click(screen.getByRole('tab', { name: 'Strengths' }));
    expect(screen.getByText(/not enough recent evidence/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Needs practice' }));
    expect(screen.getAllByText('More evidence needed').length).toBeGreaterThan(0);
  });
});
