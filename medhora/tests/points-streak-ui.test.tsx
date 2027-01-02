import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StudentAppShell from '../src/components/StudentAppShell';
import type { StudentSummary } from '../src/lib/api';

const mockUser = {
  uid: 'student-1',
  email: 'synthetic-student',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

// The shell reads the canonical wallet on mount; this stub keeps the test offline.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ balance: 0, lifetimeEarned: 0, lifetimeSpent: 0, history: [] }),
  } as Response)));
});

const baseProfile = {
  persona: 'student' as const,
  fullName: 'Synthetic Learner',
  age: 10,
  primaryLevel: 4,
  mathsPathway: null,
  practiseAsStudent: false,
};

function renderShell(summary: StudentSummary | null) {
  return render(
    <StudentAppShell
      user={mockUser}
      profile={baseProfile}
      topicRows={[]}
      curriculumId=""
      onTopicChange={vi.fn()}
      summary={summary}
      summaryLoading={false}
      summaryError=""
      onEditProfile={vi.fn()}
      onSignOut={vi.fn()}
      practiceContent={<div>Practice child</div>}
    />
  );
}

describe('StudentAppShell points and streak', () => {
  it('shows 0 points and 0 day streak with honest empty-state copy when there are no answers', async () => {
    renderShell({
      attempts: 0,
      correct: 0,
      incorrect: 0,
      topicsPractised: 0,
      activityDaysLast7: 0,
      activityDatesLast7: [],
      lastActive: null,
      points: 0,
      streakDays: 0,
      recentAttempts: [],
      accuracyByTopic: [],
    });

    const pointsBtn = screen.getByRole('button', { name: /0 pts/i });
    const streakBtn = screen.getByRole('button', { name: /0 days streak/i });
    expect(pointsBtn).toBeTruthy();
    expect(streakBtn).toBeTruthy();

    fireEvent.click(pointsBtn);
    expect(await screen.findByText(/no points yet/i)).toBeTruthy();
  });

  it('shows real points and singular/plural streak from summary', () => {
    renderShell({
      attempts: 3,
      correct: 2,
      incorrect: 1,
      topicsPractised: 1,
      activityDaysLast7: 1,
      activityDatesLast7: ['2026-12-31'],
      lastActive: '2026-12-31 01:00:00',
      points: 24,
      streakDays: 1,
      recentAttempts: [],
      accuracyByTopic: [],
    });

    expect(screen.getByRole('button', { name: /24 pts/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /1 day streak/i })).toBeTruthy();
  });
});
