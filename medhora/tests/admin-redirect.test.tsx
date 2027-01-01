import { render, waitFor } from '@testing-library/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { vi } from 'vitest';
import { accountFirstName, shouldSendAdminHome, useAdminRedirect } from '../src/lib/useAdminRedirect';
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

function signInAs(user: User, role: string) {
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as never);
  vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (nextUser: User | null) => void) => {
    callback(user);
    return () => {};
  }) as never);
  vi.mocked(medhoraRequest).mockResolvedValue({ uid: user.uid, role } as never);
}

describe('useAdminRedirect', () => {
  it('sends a signed-in admin from the home page to the admin dashboard', async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    const user = { uid: 'admin-1' } as unknown as User;
    signInAs(user, 'admin');

    render(<Harness enabled />);

    await waitFor(() => expect(window.location.pathname).toBe('/admin'));
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me');
  });

  it('sends a signed-in admin from the practice page to the admin dashboard', async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/practice');
    const user = { uid: 'admin-1' } as unknown as User;
    signInAs(user, 'admin');

    render(<Harness enabled />);

    await waitFor(() => expect(window.location.pathname).toBe('/admin'));
  });

  it('sends a signed-in teacher from the home page to the teacher workspace', async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    const user = { uid: 'teacher-1' } as unknown as User;
    signInAs(user, 'teacher');

    render(<Harness enabled />);

    await waitFor(() => expect(window.location.pathname).toBe('/teacher'));
    expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me');
  });

  it('leaves students and parents on the home page', async () => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    const user = { uid: 'parent-1' } as unknown as User;
    signInAs(user, 'parent');

    render(<Harness enabled />);

    await waitFor(() => expect(medhoraRequest).toHaveBeenCalledWith(user, '/api/me'));
    expect(window.location.pathname).toBe('/');
  });
});

describe('shouldSendAdminHome', () => {
  it('is true on the home page and the practice page', () => {
    expect(shouldSendAdminHome('/', '')).toBe(true);
    expect(shouldSendAdminHome('/practice', '')).toBe(true);
  });

  it('is false on the parent view link and on other pages', () => {
    expect(shouldSendAdminHome('/', '?view=parent')).toBe(false);
    expect(shouldSendAdminHome('/admin', '')).toBe(false);
    expect(shouldSendAdminHome('/reviewer', '')).toBe(false);
  });
});

describe('accountFirstName', () => {
  it('uses the first name from the Google profile and falls back to the email', () => {
    expect(accountFirstName({ displayName: 'Synthetic Admin', email: 'synthetic-admin' } as unknown as User)).toBe('Synthetic');
    expect(accountFirstName({ displayName: null, email: 'synthetic-admin' } as unknown as User)).toBe('synthetic-admin');
    expect(accountFirstName(null)).toBe('');
  });
});
