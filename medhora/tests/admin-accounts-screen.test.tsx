import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import { medhoraRequest } from '../src/lib/api';
import AccountsPage from '../src/pages/AccountsPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));
vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

const admin = { email: 'synthetic-admin' } as User;
const accounts = [{ uid: 'user-2', displayName: 'User Two', role: 'student', enabled: 1, primaryLevel: 3, pathway: 'standard' }];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (user: User | null) => void)(admin);
    return vi.fn();
  });
  vi.mocked(medhoraRequest).mockImplementation(async (_user, path, init) => {
    if (path === '/api/admin/accounts') return { accounts } as never;
    if (path === '/api/admin/accounts/user-2' && init?.method === 'PATCH') return { updated: true, account: { uid: 'user-2', role: 'guardian', enabled: 1 } } as never;
    return {} as never;
  });
});

describe('admin accounts screen', () => {
  it('changes a role and shows the update message', async () => {
    render(<AccountsPage />);
    const select = await screen.findByDisplayValue('Student');
    fireEvent.change(select, { target: { value: 'guardian' } });
    await waitFor(() => expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/accounts/user-2', expect.objectContaining({ method: 'PATCH' })));
    await waitFor(() => expect(screen.getByText('Role updated.')).toBeInTheDocument());
  });
});