import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle } from '../src/lib/firebase';
import { medhoraRequest } from '../src/lib/api';
import TeacherPage from '../src/pages/TeacherPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));
vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

const teacher = { uid: 'teacher-1', displayName: 'Synthetic Teacher', email: 'teacher@example.invalid' } as User;

function signInAs(user: User | null) {
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (user: User | null) => void)(user);
    return vi.fn();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('teacher workspace', () => {
  it('opens the workspace for an approved teacher', async () => {
    signInAs(teacher);
    vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
      if (path === '/api/me') return { uid: 'teacher-1', role: 'teacher' } as never;
      if (path === '/api/me/profile') return { profile: { persona: 'teacher', fullName: 'Synthetic Teacher' } } as never;
      return {} as never;
    });

    render(<TeacherPage />);

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Teacher workspace' })).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/Welcome, Synthetic/i)).toBeInTheDocument());
    expect(screen.getByText(/Approved by an administrator/i)).toBeInTheDocument();
    expect(medhoraRequest).toHaveBeenCalledWith(teacher, '/api/me');
  });

  it('refuses an account without the teacher role', async () => {
    signInAs(teacher);
    vi.mocked(medhoraRequest).mockResolvedValue({ uid: 'teacher-1', role: 'student' } as never);

    render(<TeacherPage />);

    expect(await screen.findByRole('heading', { name: 'Teacher access only' })).toBeInTheDocument();
    expect(screen.getByText(/administrator must approve this account/i)).toBeInTheDocument();
  });

  it('fails closed when teacher access cannot be confirmed', async () => {
    signInAs(teacher);
    vi.mocked(medhoraRequest).mockRejectedValue(new Error('access check unavailable'));

    render(<TeacherPage />);

    expect(await screen.findByRole('heading', { name: 'Teacher access unavailable' })).toBeInTheDocument();
    expect(screen.getByText(/could not confirm teacher access/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Teacher workspace' })).not.toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in', async () => {
    signInAs(null);

    render(<TeacherPage />);

    expect(await screen.findByRole('heading', { name: 'MEDHORA for teachers' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalled());
  });
});
