import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { User } from 'firebase/auth';
import MasteryProgress from '../src/components/MasteryProgress';
import StudentAppShell from '../src/components/StudentAppShell';
import type { StudentProgress, StudentSummary } from '../src/lib/api';

const mockUser = { uid: 'student-1', email: 'synthetic-student' } as unknown as User;

const baseProfile = {
  persona: 'student' as const,
  fullName: 'Synthetic Learner',
  age: 10,
  primaryLevel: 4,
  mathsPathway: null,
  practiseAsStudent: false,
};

const progress: StudentProgress = {
  objectives: [
    {
      objectiveId: 'p1_number_bonds_10',
      code: 'P1-WN-01',
      title: 'Number bonds to 10',
      topic: 'Addition & Subtraction Within 10',
      attempts: 4,
      correct: 3,
      mastery: 'Great progress',
      revisitDue: true,
      nextReviewAt: '2026-01-11T00:00:00.000Z',
    },
    {
      objectiveId: 'p1_add_sub_20',
      code: 'P1-WN-02',
      title: 'Making 10 to add within 20',
      topic: 'Addition & Subtraction Within 20',
      attempts: 2,
      correct: 2,
      mastery: 'Building confidence',
      revisitDue: false,
      nextReviewAt: null,
    },
  ],
  revisitPrompts: [
    { objectiveId: 'p1_number_bonds_10', title: 'Number bonds to 10', nextReviewAt: '2026-01-11T00:00:00.000Z' },
  ],
};

const emptySummary: StudentSummary = {
  attempts: 0,
  correct: 0,
  incorrect: 0,
  topicsPractised: 0,
  activityDaysLast7: 0,
  activityDatesLast7: [],
  lastActive: null,
  recentAttempts: [],
  accuracyByTopic: [],
};

function renderShell(next: StudentProgress | null, loading = false) {
  return render(
    <StudentAppShell
      user={mockUser}
      profile={baseProfile}
      topicRows={[]}
      curriculumId=""
      onTopicChange={vi.fn()}
      summary={emptySummary}
      summaryLoading={false}
      summaryError=""
      progress={next}
      progressLoading={loading}
      onEditProfile={vi.fn()}
      onSignOut={vi.fn()}
      practiceContent={<div>Practice child</div>}
    />,
  );
}

describe('student home mastery card', () => {
  it('stays small: at most three objectives plus one come-back line', () => {
    const many: StudentProgress = {
      objectives: Array.from({ length: 6 }, (_, index) => ({
        ...progress.objectives[1]!,
        objectiveId: `objective-${index}`,
        title: `Objective ${index}`,
      })),
      revisitPrompts: progress.revisitPrompts,
    };
    render(<MasteryProgress progress={many} loading={false} />);

    const list = screen.getByRole('list', { name: /what you have been practising/i });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText(/come back to this/i)).toBeInTheDocument();
  });

  it('shows the engine mastery label per objective and links to the full page', () => {
    render(<MasteryProgress progress={progress} loading={false} />);

    const list = screen.getByRole('list', { name: /what you have been practising/i });
    expect(within(list).getByText('Number bonds to 10')).toBeInTheDocument();
    expect(within(list).getByText('Great progress')).toBeInTheDocument();
    expect(within(list).getByText('Building confidence')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /see all my progress/i })).toHaveAttribute('href', '/progress');
  });

  it('never shows a weak, slow, behind or ranking word', () => {
    render(<MasteryProgress progress={progress} loading={false} />);

    const text = document.body.textContent?.toLowerCase() ?? '';
    for (const banned of ['weak', 'slow', 'behind', 'below', 'struggling', 'rank', 'percentile']) {
      expect(text).not.toContain(banned);
    }
  });

  it('keeps an honest empty state with a link to practice', () => {
    render(<MasteryProgress progress={{ objectives: [], revisitPrompts: [] }} loading={false} />);

    expect(screen.getByText(/your learning picture will grow here/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start practising/i })).toHaveAttribute('href', '/practice');
  });

  it('shows the card and the Progress link inside the student shell', () => {
    renderShell(progress);

    expect(screen.getByRole('heading', { name: /mastery & progress/i })).toBeInTheDocument();
    expect(screen.getByText('Number bonds to 10')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^◎? ?progress$/i }).length).toBeGreaterThan(0);
  });

  it('shows the empty state on the home screen when nothing is saved yet', () => {
    renderShell(null);
    expect(screen.getByText(/your learning picture will grow here/i)).toBeInTheDocument();
  });
});
