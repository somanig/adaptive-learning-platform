import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { vi } from 'vitest';
import LandingPage, { StudentHome } from '../src/pages/LandingPage';
import { medhoraRequest } from '../src/lib/api';
import { getFirebaseAuth } from '../src/lib/firebase';

vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn(() => () => {}) }));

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

  it('links the footer to the help page and the FAQ', () => {
    render(<LandingPage />);
    expect(screen.getByRole('link', { name: /help and faq/i })).toHaveAttribute('href', '/help');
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

  it('renders the signed-in student home using the saved learning summary', async () => {
    vi.mocked(medhoraRequest).mockResolvedValue({
      attempts: 8, correct: 6, incorrect: 2, topicsPractised: 3,
      activityDaysLast7: 2, activityDatesLast7: ['2026-12-30', '2026-12-31'],
      lastActive: '2026-12-31 10:00:00',
      recentAttempts: [{ attemptId: 'a1', curriculumId: 'c1', topic: 'Fractions', outcome: 'correct', createdAt: '2026-12-31 10:00:00' }],
      accuracyByTopic: [{ topic: 'Fractions', correct: 3, incorrect: 1, accuracy: 75 }],
    } as never);
    const user = { displayName: 'Sample Learner', email: 'synthetic-learner' } as unknown as User;
    render(<StudentHome user={user} />);
    expect(screen.getByRole('heading', { name: /Welcome back, Sample/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('8')).toBeInTheDocument());
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getAllByText('2').length).toBeGreaterThan(0);
    expect(screen.getByText('Incorrect answers')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getAllByText(/2 active days/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fractions').length).toBeGreaterThan(0);
    expect(screen.getByText('75% accuracy')).toBeInTheDocument();
    expect(screen.queryByText(/Your personal summary is not connected yet/i)).not.toBeInTheDocument();
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me/summary');
  });

  it('shows honest empty states when the saved learning summary has no attempts', async () => {
    vi.mocked(medhoraRequest).mockResolvedValue({
      attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
      activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
      recentAttempts: [], accuracyByTopic: [],
    } as never);
    const user = { displayName: 'New Learner', getIdToken: vi.fn() } as unknown as User;
    render(<StudentHome user={user} />);
    await waitFor(() => expect(screen.getAllByText('0').length).toBeGreaterThan(0));
    expect(screen.getByText('No saved practice yet')).toBeInTheDocument();
    expect(screen.getByText('Your topic journey starts here')).toBeInTheDocument();
    expect(screen.getByText(/No practice activity has been recorded/i)).toBeInTheDocument();
  });

  it('hands a signed-in teacher persona to the teacher workspace', async () => {
    vi.clearAllMocks();
    const user = { uid: 'teacher-1', displayName: 'Synthetic Teacher' } as unknown as User;
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as never);
    vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (nextUser: User | null) => void) => {
      callback(user);
      return () => {};
    }) as never);
    vi.mocked(medhoraRequest).mockResolvedValueOnce({ profile: { persona: 'teacher' } } as never);

    render(<LandingPage />);

    await waitFor(() => expect(screen.getByText(/Opening your teacher workspace/i)).toBeInTheDocument());
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me/profile');
    expect(screen.queryByRole('heading', { name: /Welcome back/i })).not.toBeInTheDocument();
  });

  it('routes a signed-in parent persona to the parent dashboard', async () => {
    vi.clearAllMocks();
    const user = { uid: 'guardian-1', displayName: 'Sample Parent' } as unknown as User;
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as never);
    vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (nextUser: User | null) => void) => {
      callback(user);
      return () => {};
    }) as never);
    vi.mocked(medhoraRequest)
      .mockResolvedValueOnce({ profile: { persona: 'parent' } } as never)
      .mockResolvedValueOnce({ children: [] } as never);

    render(<LandingPage />);

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Parent Dashboard' })).toBeInTheDocument());
    expect(medhoraRequest).toHaveBeenNthCalledWith(1, user, '/api/me/profile');
    expect(medhoraRequest).toHaveBeenNthCalledWith(2, user, '/api/guardian/children');
    expect(screen.queryByRole('heading', { name: /Welcome back/i })).not.toBeInTheDocument();
  });
});
