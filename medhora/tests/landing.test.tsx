import { render, screen } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import type { User } from 'firebase/auth';
import LandingPage, { StudentHome } from '../src/pages/LandingPage';
import { medhoraRequest } from '../src/lib/api';

vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

const emptySummary = {
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  recentAttempts: [], accuracyByTopic: [],
};

beforeEach(() => {
  vi.mocked(medhoraRequest).mockResolvedValue(emptySummary as never);
});

describe('LandingPage', () => {
  it('renders the MEDHORA wordmark', () => {
    render(<LandingPage />);
    expect(screen.getAllByText('MEDHORA').length).toBeGreaterThan(0);
  });

  it('renders the approved multi-subject learning message', () => {
    render(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Every subject\.Every learner\.Every step forward\./,
    );
    expect(screen.getByText(/A more thoughtful way to learn, built around each student.*Primary through Secondary/)).toBeInTheDocument();
  });

  it('introduces family and educator pathways without claiming they are live', () => {
    render(<LandingPage />);
    expect(screen.getByRole('heading', { name: /supporting the people around every learner/i })).toBeInTheDocument();
    expect(screen.getByText(/Family workspace in development/i)).toBeInTheDocument();
    expect(screen.getByText(/Educator workspace in development/i)).toBeInTheDocument();
  });

  it('states that MEDHORA is always free for learners', () => {
    render(<LandingPage />);
    expect(screen.getByText(/Always free for learners/i)).toBeInTheDocument();
    expect(screen.getByText(/Always free\. Built to help every learner grow\./i)).toBeInTheDocument();
  });

  it('links learners to the practice sign-in screen', () => {
    render(<LandingPage />);
    const signInLinks = screen.getAllByRole('link', { name: /sign in/i });
    expect(signInLinks.length).toBeGreaterThan(0);
    expect(signInLinks[0]).toHaveAttribute('href', '/practice');
  });

  it('renders the signed-in student dashboard with an honest empty learning history', async () => {
    const user = { displayName: 'Sample Learner', email: 'learner@example.test' } as unknown as User;
    render(<StudentHome user={user} />);
    expect(screen.getByRole('heading', { name: /Welcome back, Sample/i })).toBeInTheDocument();
    expect(await screen.findByText(/From your saved practice activity/i)).toBeInTheDocument();
    expect(screen.getByText('No saved practice yet')).toBeInTheDocument();
    expect(screen.getByText(/No practice activity has been recorded in the last seven days/i)).toBeInTheDocument();
    expect(screen.queryByText(/Not available/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\b(?:90|95|100)%\b/)).not.toBeInTheDocument();
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me/summary');
  });

  it('renders real summary values and recent attempts from the API', async () => {
    vi.mocked(medhoraRequest).mockResolvedValue({
      attempts: 3, correct: 2, incorrect: 1, topicsPractised: 1,
      activityDaysLast7: 2, activityDatesLast7: ['2026-12-30'], lastActive: '2026-12-30 10:00:00',
      recentAttempts: [{ attemptId: 'attempt-1', curriculumId: 'objective-1', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-30 10:00:00' }],
      accuracyByTopic: [{ topic: 'Fractions', correct: 2, incorrect: 1, accuracy: 67 }],
    } as never);
    const user = { displayName: 'Sample Learner', email: 'learner@example.test' } as unknown as User;
    render(<StudentHome user={user} />);
    expect((await screen.findAllByText('Fractions')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('67% accuracy')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('2 active days')).toBeInTheDocument();
  });

});
