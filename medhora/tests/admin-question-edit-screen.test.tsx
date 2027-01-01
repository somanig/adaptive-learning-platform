import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
const overview = { students: 1, attempts: 1, correct: 1, incorrect: 0, activeDaysLast7: 1, objectivesPractised: 1, curriculumObjectives: 1 };
const topics = [{ id: 't1', title: 'Topic one', released: false, gate: { canRelease: false, released: true, reasons: [], questionCount: 1, approvedCount: 0 } }];
const queue = { topic: { id: 't1', title: 'Topic one', released: true }, gate: { released: true }, summary: { total: 1, approved: 0, rejected: 0, missing: 1 }, questions: [{ id: 'q1', ordinal: 1, text: 'Old stem', answer: 'A', dimensions: [], checks: [], contentHash: 'h', reviewPass: 1, signoff: null, flags: [], flagReasons: [] }] };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (user: User | null) => void)(admin);
    return vi.fn();
  });
  vi.mocked(medhoraRequest).mockImplementation(async (_user, path, init) => {
    if (path === '/api/admin/summary') return overview as never;
    if (path.startsWith('/api/admin/students?')) return { students: [] } as never;
    if (path === '/api/enrollments') return { requests: [] } as never;
    if (path === '/api/release-gates') return { topics } as never;
    if (path === '/api/signoff-queue/t1') return queue as never;
    if (path === '/api/admin/questions/q1' && init?.method === 'PATCH') {
      return { updated: true, released: false } as never;
    }
    if (path === '/api/admin/questions/q1') return { review: { prompt: 'Old stem', options: ['A', 'B'], answer: 'A', hintLadder: { L0: 'Old hint' } } } as never;
    return {} as never;
  });
});

describe('admin question edit screen', () => {
  it('saves an edit and shows the topic as not released', async () => {
    render(<AdminPage />);
    const editButton = await screen.findByRole('button', { name: /Edit a question/i });
    await waitFor(() => expect(editButton).not.toBeDisabled());
    fireEvent.click(editButton);
    await screen.findByDisplayValue('Choose topic');
    const topicSelect = await screen.findByDisplayValue('Choose topic');
    fireEvent.change(topicSelect, { target: { value: 't1' } });
    await waitFor(() => expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/signoff-queue/t1'));
    const questionSelect = await screen.findByDisplayValue('Choose question');
    fireEvent.change(questionSelect, { target: { value: 'q1' } });
    await waitFor(() => expect(screen.getByDisplayValue('Old stem')).toBeInTheDocument());
    fireEvent.change(screen.getByDisplayValue('Old stem'), { target: { value: 'New stem' } });
    fireEvent.click(screen.getByRole('button', { name: /Save question/i }));
    await waitFor(() => expect(screen.getByText(/Topic is not released/i)).toBeInTheDocument());
  });
});
