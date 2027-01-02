import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StudentAppShell from '../src/components/StudentAppShell';

const mockUser = {
  uid: 'student-1',
  email: 'synthetic-student',
} as unknown as User;

const profile = {
  persona: 'student' as const,
  fullName: 'Synthetic Learner',
  age: 10,
  primaryLevel: 4,
  mathsPathway: null,
  practiseAsStudent: false,
};

function renderShell() {
  return render(
    <StudentAppShell
      user={mockUser}
      profile={profile}
      topicRows={[]}
      curriculumId=""
      onTopicChange={vi.fn()}
      summary={null}
      summaryLoading={false}
      summaryError=""
      onEditProfile={vi.fn()}
      onSignOut={vi.fn()}
      practiceContent={<div>Practice child</div>}
    />
  );
}

describe('Support Medhora entry point', () => {
  it('opens an honest modal that leads to the working support page', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: /Support Medhora/i }));

    const modal = screen.getByRole('dialog', { name: 'Support Medhora' });
    expect(within(modal).getByText(/Supporting Medhora is voluntary/i)).toBeTruthy();
    expect(within(modal).getByText(/Supporting is a grown-up choice/i)).toBeTruthy();
    expect(within(modal).queryByText(/disabled pending verification/i)).toBeNull();

    const link = within(modal).getByRole('link', { name: 'See support options' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/donate');
  });

  it('closes the modal and leaves the child on their own screen', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: /Support Medhora/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Return to Medhora' }));
    expect(screen.queryByRole('dialog', { name: 'Support Medhora' })).toBeNull();
  });

  it('opens the same modal from the account menu', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Support Medhora' }));
    expect(screen.getByRole('dialog', { name: 'Support Medhora' })).toBeTruthy();
  });
});
