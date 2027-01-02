import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StudentAppShell from '../src/components/StudentAppShell';
import type { DailyTask } from '../src/lib/api';

const mockUser = { uid: 'student-1', email: 'synthetic-student' } as unknown as User;

const baseProfile = {
  persona: 'student' as const,
  fullName: 'Synthetic Learner',
  age: 10,
  primaryLevel: 4,
  mathsPathway: null,
  practiseAsStudent: false,
};

function dailyTask(overrides: Partial<DailyTask> = {}): DailyTask {
  return {
    date: '2026-12-31',
    targetQuestions: 6,
    focuses: [
      { objectiveId: 'p4-fractions-1', title: 'Fractions of a set', reason: 'revisit' },
      { objectiveId: 'p4-decimals-1', title: 'Comparing decimals', reason: 'keep_practising' },
    ],
    answeredToday: 2,
    completedToday: false,
    streakDays: 2,
    badges: [
      { id: 'first-daily-task', title: 'First daily task', detail: 'Finish your first daily task.', earned: true, earnedOn: '2026-12-30' },
      { id: 'three-days-running', title: 'Three days running', detail: 'Finish your daily task three days in a row.', earned: false, earnedOn: null },
    ],
    ...overrides,
  };
}

function renderShell(daily: DailyTask | null, dailyLoading = false) {
  return render(
    <StudentAppShell
      user={mockUser}
      profile={baseProfile}
      topicRows={[]}
      curriculumId=""
      onTopicChange={vi.fn()}
      summary={null}
      summaryLoading={false}
      summaryError=""
      daily={daily}
      dailyLoading={dailyLoading}
      onEditProfile={vi.fn()}
      onSignOut={vi.fn()}
      practiceContent={<div>Practice child</div>}
    />,
  );
}

describe('today daily task card', () => {
  it('shows the objectives for today with the questions done so far', () => {
    renderShell(dailyTask());
    const card = screen.getByRole('region', { name: "Today's task" });
    expect(card).toBeTruthy();
    expect(screen.getByText('Fractions of a set')).toBeTruthy();
    expect(screen.getByText('Comparing decimals')).toBeTruthy();
    expect(screen.getByText('2 of 6 questions done. 4 to go.')).toBeTruthy();
    expect(screen.getByText('♨ 2 days in a row')).toBeTruthy();
  });

  it('shows the finished state instead of the start button when today is done', () => {
    renderShell(dailyTask({ answeredToday: 6, completedToday: true }));
    expect(screen.getByText('All done for today: 6 questions answered.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: "Start today's task" })).toBeNull();
  });

  it('shows the earned badge and the next badge to work towards', () => {
    renderShell(dailyTask());
    expect(screen.getByText('✓ First daily task')).toBeTruthy();
    expect(screen.getByText('Next badge: Three days running')).toBeTruthy();
  });

  it('offers the start button while today is unfinished', () => {
    renderShell(dailyTask());
    expect(screen.getByRole('button', { name: "Start today's task" })).toBeTruthy();
  });

  it('hides the card when the task is not available', () => {
    renderShell(null);
    expect(screen.queryByRole('region', { name: "Today's task" })).toBeNull();
  });

  it('hides the card when there is nothing to build a task from', () => {
    renderShell(dailyTask({ focuses: [], targetQuestions: 0 }));
    expect(screen.queryByRole('region', { name: "Today's task" })).toBeNull();
  });

  it('shows a calm loading line while the task is fetched', () => {
    renderShell(null, true);
    expect(screen.getByText("Loading today's task…")).toBeTruthy();
  });

  it('never uses a ranking, ability or score word', () => {
    const { container } = renderShell(dailyTask());
    const text = (container.textContent ?? '').toLowerCase();
    for (const banned of ['weak', 'slow', 'behind', 'rank', 'score', 'ability', 'top of']) {
      expect(text).not.toContain(banned);
    }
  });
});
