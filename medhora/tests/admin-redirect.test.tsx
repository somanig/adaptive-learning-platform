import { render, waitFor } from '@testing-library/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { vi } from 'vitest';
import { useAdminRedirect } from '../src/lib/useAdminRedirect';
import { medhoraRequest } from '../src/lib/api';
import { getFirebaseAuth } from '../src/lib/firebase';

vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn(() => () => {}) }));

vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(() => new Promise(() => {})),
  signOutMedhora: vi.fn(),
}));

function Harness({ enabled }: { enabled: boolean }) {
  useAdminRedirect(enabled);
  return null;
}

describe('useAdminRedirect', () => {
  it('sends a signed-in admin from the home page to the admin dashboard', async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    const user = { uid: 'admin-1' } as unknown as User;
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as never);
    vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (nextUser: User | null) => void) => {
      callback(user);
      return () => {};
    }) as never);
    vi.mocked(medhoraRequest).mockResolvedValue({ uid: 'admin-1', role: 'admin' } as never);

    render(<Harness enabled />);

    await waitFor(() => expect(window.location.pathname).toBe('/admin'));
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me');
  });

  it('leaves students and parents on the home page', async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    const user = { uid: 'parent-1' } as unknown as User;
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as never);
    vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (nextUser: User | null) => void) => {
      callback(user);
      return () => {};
    }) as never);
    vi.mocked(medhoraRequest).mockResolvedValue({ uid: 'parent-1', role: 'parent' } as never);

    render(<Harness enabled />);

    await waitFor(() => expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me'));
    expect(window.location.pathname).toBe('/');
  });
});
