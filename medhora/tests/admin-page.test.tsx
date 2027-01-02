import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import { medhoraRequest } from '../src/lib/api';
import AdminPage from '../src/pages/AdminPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));
vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

const admin = { email: 'synthetic-admin' } as User;
const overview = {
  students: 7, attempts: 25, correct: 19, incorrect: 6,
  activeDaysLast7: 12, objectivesPractised: 18, curriculumObjectives: 288,
};
const students = [{
  uid: 'learner-1', displayName: 'Sample Learner', level: 6,
  pathway: 'standard', attempts: 4, lastActive: '2026-12-31 10:00:00',
}];
const detail = {
  student: students[0],
  attempts: 4, correct: 3, incorrect: 1, topicsPractised: 1,
  activityDaysLast7: 2, activityDatesLast7: ['2026-12-30', '2026-12-31'],
  lastActive: '2026-12-31 10:00:00',
  recentAttempts: [{
    attemptId: 'attempt-1', curriculumId: 'math-1', topic: 'Fractions',
    outcome: 'correct', createdAt: '2026-12-31 10:00:00',
  }],
  accuracyByTopic: [{ topic: 'Fractions', correct: 3, incorrect: 1, accuracy: 75 }],
};

describe('MEDHORA administrator workspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (user: User | null) => void)(admin);
      return vi.fn();
    });
    vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
      if (path === '/api/admin/summary') return overview as never;
      if (path.startsWith('/api/admin/students?')) return { students } as never;
      if (path === '/api/admin/students/learner-1') return detail as never;
      return {} as never;
    });
  });

  it('renders database-backed platform counts and a selected student record', async () => {
    render(<AdminPage />);
    expect(await screen.findByRole('heading', { name: 'Administrator dashboard' })).toBeInTheDocument();
    expect(await screen.findByText('25')).toBeInTheDocument();
    expect(await screen.findByText('18 / 288')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /Sample Learner/i }));
    expect(await screen.findByRole('heading', { name: 'Sample Learner' })).toBeInTheDocument();
    expect((await screen.findAllByText('Fractions')).length).toBeGreaterThan(0);
    expect(await screen.findByText('75%')).toBeInTheDocument();
    expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/students/learner-1');
    expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help?workspace=admin');
  });

  it('shows an access-denied state when the Worker rejects a non-admin account', async () => {
    vi.mocked(medhoraRequest).mockRejectedValue(new Error('Administrator access required.'));
    render(<AdminPage />);
    expect(await screen.findByRole('heading', { name: 'Administrator access only' })).toBeInTheDocument();
    expect(screen.getByText(/student records are not available/i)).toBeInTheDocument();
  });
});
