import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import { medhoraRequest } from '../src/lib/api';
import AuditPage from '../src/pages/AuditPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));
vi.mock('../src/lib/api', () => ({ medhoraRequest: vi.fn() }));

const admin = { email: 'synthetic-admin' } as User;
const entries = [
  { id: 'e1', at: '2027-01-01T12:00:00.000Z', kind: 'account', action: 'account_change', actorUid: 'actor-1', actorName: 'Actor One', actorRole: 'admin', targetUid: 'target-1', targetName: 'Target One', summary: 'Changed account Target One' },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as never);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    if (typeof callback === 'function') (callback as (user: User | null) => void)(admin);
    return vi.fn();
  });
  vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
    if (String(path).startsWith('/api/admin/audit')) {
      if (String(path).includes('kind=account')) return { entries } as never;
      return { entries: [] } as never;
    }
    return {} as never;
  });
});

describe('admin audit screen', () => {
  it('shows the empty state', async () => {
    render(<AuditPage />);
    await waitFor(() => expect(screen.getByText('No audit entries found.')).toBeInTheDocument());
  });

  it('shows a filtered list', async () => {
    render(<AuditPage />);
    const select = await screen.findByDisplayValue('All');
    fireEvent.change(select, { target: { value: 'account' } });
    await waitFor(() => expect(medhoraRequest).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText('Changed account Target One')).toBeInTheDocument());
  });
});
