import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ParentOnboardingGuide } from '../src/components/ParentOnboardingGuide';

function step(number: number) {
  return screen.getByTestId(`parent-guide-step-${number}`);
}

describe('ParentOnboardingGuide', () => {
  it('starts a new parent on step 1 and tells them where the code is', () => {
    render(<ParentOnboardingGuide linkedCount={0} consentedCount={0} loading={false} />);

    expect(screen.getByTestId('parent-guide-progress').textContent).toBe('Step 1 of 3');
    expect(step(1).dataset.state).toBe('current');
    expect(step(2).dataset.state).toBe('todo');
    expect(step(3).dataset.state).toBe('todo');
    expect(screen.getByText(/ask your child for their link code/i)).toBeTruthy();
    expect(screen.getByText(/6-character code/i)).toBeTruthy();
  });

  it('moves to consent once a child is linked', () => {
    render(<ParentOnboardingGuide linkedCount={1} consentedCount={0} loading={false} />);

    expect(screen.getByTestId('parent-guide-progress').textContent).toBe('Step 3 of 3');
    expect(step(1).dataset.state).toBe('done');
    expect(step(2).dataset.state).toBe('done');
    expect(step(3).dataset.state).toBe('current');
    expect(step(3).getAttribute('aria-current')).toBe('step');
  });

  it('says so plainly when linking and consent are both done', () => {
    render(<ParentOnboardingGuide linkedCount={2} consentedCount={2} loading={false} />);

    expect(screen.getByRole('heading', { name: /you are all set/i })).toBeTruthy();
    expect(screen.queryByTestId('parent-guide-step-1')).toBeNull();
    expect(screen.getByText(/not a score or a measure of how clever they are/i)).toBeTruthy();
  });

  it('waits instead of guessing while the account is loading', () => {
    render(<ParentOnboardingGuide linkedCount={0} consentedCount={0} loading />);

    expect(screen.getByTestId('parent-guide-progress').textContent).toBe('Checking your account…');
  });
});
