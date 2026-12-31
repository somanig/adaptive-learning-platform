import { fireEvent, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { vi } from 'vitest';
import LandingPage, { StudentHome } from '../src/pages/LandingPage';

vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(() => new Promise(() => {})),
  signOutMedhora: vi.fn(),
}));

describe('LandingPage', () => {
  it('renders the MEDHORA wordmark and the new Primary Mathematics hero', () => {
    render(<LandingPage />);
    expect(screen.getAllByText('MEDHORA').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Build understanding.One step at a time.',
    );
    expect(screen.getAllByText(/Singapore MOE Primary Mathematics/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/FREE PILOT/i).length).toBeGreaterThan(0);
  });

  it('shows only true curriculum facts in the proof row and numbers band', () => {
    render(<LandingPage />);
    expect(screen.getAllByText(/288/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Primary 1 to 6/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Standard & Foundation/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Primary 5 and 6/i).length).toBeGreaterThan(0);
  });

  it('shows an algebra practice example clearly labelled as illustrative', () => {
    render(<LandingPage />);
    expect(screen.getByText(/ILLUSTRATIVE QUESTION/i)).toBeInTheDocument();
    expect(screen.getAllByText('3x + 5 = 20').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('x = 5')).toBeInTheDocument();
    expect(screen.getByText(/Example screen only/i)).toBeInTheDocument();
    expect(screen.getByText(/Not a learner record or progress report/i)).toBeInTheDocument();
    expect(screen.getByText(/PROGRESS CARD EXAMPLE/i)).toBeInTheDocument();
    expect(screen.getByText(/Illustrative layout only — no learner metrics/i)).toBeInTheDocument();
  });

  it('routes account creation and sign-in to the existing Google sign-in flow', () => {
    render(<LandingPage />);
    const createLinks = screen.getAllByRole('link', { name: /create account/i });
    const signInLinks = screen.getAllByRole('link', { name: /sign in/i });
    expect(createLinks.length).toBeGreaterThan(0);
    expect(signInLinks.length).toBeGreaterThan(0);
    expect(createLinks[0]).toHaveAttribute('href', '/practice');
    expect(signInLinks[0]).toHaveAttribute('href', '/practice');
  });

  it('opens and closes the FAQ accordion accessibly', () => {
    render(<LandingPage />);
    const accessQuestion = screen.getByRole('button', { name: /how do i access the medhora pilot/i });
    const levelQuestion = screen.getByRole('button', { name: /which levels and pathways are included/i });
    expect(accessQuestion).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(levelQuestion);
    expect(levelQuestion).toHaveAttribute('aria-expanded', 'true');
    expect(accessQuestion).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(levelQuestion);
    expect(levelQuestion).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not claim future subjects are available or add fabricated proof points', () => {
    render(<LandingPage />);
    expect(screen.queryByText('Science', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText('English', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText('Secondary', { exact: true })).not.toBeInTheDocument();
    for (const claim of ['50,000', '50K', '4.9/5', 'MIT', 'Stanford', 'NUS', 'Oxford', 'GPA predictor', 'AI note summary']) {
      expect(screen.queryByText(claim, { exact: true })).not.toBeInTheDocument();
    }
  });

  it('renders the signed-in student home without inventing learner metrics', () => {
    const user = { displayName: 'Sample Learner', email: 'learner@example.test' } as unknown as User;
    render(<StudentHome user={user} />);
    expect(screen.getByRole('heading', { name: /Welcome back, Sample/i })).toBeInTheDocument();
    expect(screen.getByText(/Your personal summary is not connected yet/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Not available/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText(/Activity days are not connected yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/\b(?:90|95|100)%\b/)).not.toBeInTheDocument();
  });
});
