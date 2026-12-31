import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import PracticePage from '../src/pages/PracticePage';
import p6 from '../src/data/curriculum-p6.json';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const user = {
  displayName: 'Sample Learner',
  email: 'learner@example.test',
  getIdToken: vi.fn().mockResolvedValue('valid-token'),
} as unknown as User;

function response(data: unknown) {
  return { ok: true, json: async () => data } as Response;
}

describe('MEDHORA onboarding and topic picker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') {
        (callback as (nextUser: User | null) => void)(user);
      }
      return vi.fn();
    });
  });

  it('shows the setup form for a signed-in user with no saved profile', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ profile: null }));
    vi.stubGlobal('fetch', fetchMock);

    render(<PracticePage />);

    expect(await screen.findByText('A few details first')).toBeInTheDocument();
    expect(screen.getByLabelText(/i am a/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Sample Learner');
    expect(screen.getByLabelText(/^age$/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Maths practice' })).not.toBeInTheDocument();
  });

  it('filters topics by the saved P6 pathway and sends the exact curriculum row ID', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({
        profile: {
          persona: 'student',
          fullName: 'Sample Learner',
          age: 11,
          primaryLevel: 6,
          mathsPathway: 'standard',
          practiseAsStudent: true,
        },
      }))
      .mockResolvedValueOnce(response({
        attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
        activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
        recentAttempts: [], accuracyByTopic: [],
      }))
      .mockResolvedValueOnce(response({
        attemptId: 'attempt-1',
        curriculumTitle: 'Algebra',
        question: {
          text: 'Solve for x: x + 3 = 8',
          format: 'numeric',
          answer: '5',
          steps: ['Subtract 3 from both sides.', 'x = 5.'],
          difficulty: 'medium',
          misconceptionTag: 'algebra_isolate',
        },
      }));
    vi.stubGlobal('fetch', fetchMock);

    render(<PracticePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));

    const topicPicker = await screen.findByLabelText('Topic');
    const algebraOption = screen.getByRole('option', { name: 'Algebra' }) as HTMLOptionElement;
    expect(algebraOption.value).toBe('Algebra');
    const algebraRows = (p6 as { subject: string; level: number; pathway: string; topic: string; objective_code: string }[])
      .filter((row) => row.level === 6 && row.pathway === 'standard' && row.topic === 'Algebra');
    expect(algebraRows.length).toBeGreaterThan(0);
    const exactCurriculumIds = algebraRows.map((row) => `${row.subject}-${row.level}-${row.pathway}-${row.objective_code}`);
    fireEvent.change(topicPicker, { target: { value: 'Algebra' } });
    fireEvent.click(screen.getByRole('button', { name: /start quick quiz/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const sentUrl = String(fetchMock.mock.calls[2]?.[0]);
    const sentId = new URL(sentUrl, 'https://example.test').searchParams.get('curriculumId');
    expect(sentId).not.toBeNull();
    expect(exactCurriculumIds).toContain(sentId);
    expect(await screen.findByText('Solve for x: x + 3 = 8')).toBeInTheDocument();
  });
  it('renders the eight student workspaces and honest coming-soon views', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ profile: {
        persona: 'student', fullName: 'Sample Learner', age: 11,
        primaryLevel: 6, mathsPathway: 'standard', practiseAsStudent: true,
      } }))
      .mockResolvedValueOnce(response({
        attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
        activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
        recentAttempts: [], accuracyByTopic: [],
      }));
    vi.stubGlobal('fetch', fetchMock);
    render(<PracticePage />);
    const navigation = await screen.findByRole('complementary', { name: 'Main navigation' });
    for (const name of ['Home', 'Levels & topics', 'Practice', 'Videos', 'Chill corner', 'Stories', 'Pet shop', 'Study circle']) {
      expect(within(navigation).getByRole('button', { name })).toBeInTheDocument();
    }
    fireEvent.click(within(navigation).getByRole('button', { name: 'Stories' }));
    expect(screen.getByRole('heading', { name: 'Stories' })).toBeInTheDocument();
    expect(screen.getByText(/not connected yet/i)).toBeInTheDocument();
  });

});
