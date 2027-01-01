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

const roleChange = {
  id: 'audit-1',
  kind: 'role' as const,
  action: 'role.approved',
  actorUid: 'admin-user-1',
  actorName: 'Sample Admin',
  subjectId: 'someone-1',
  subjectLabel: null,
  details: { role: 'student' },
  at: '2027-01-01T09:30:00.000Z',
};

const linkChange = {
  ...roleChange,
  id: 'audit-2',
  kind: 'link' as const,
  action: 'link.created',
  actorName: null,
  actorUid: 'guardian-user-9f3a21',
  subjectId: 'link-77',
  details: { status: 'active' },
  at: '2027-01-01T10:30:00.000Z',
};

function mockRequests(entries: unknown[], nextBefore: string | null = null) {
  vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
    if (path === '/api/admin/summary') return { students: 1, attempts: 2, correct: 1, incorrect: 1, activeDaysLast7: 1, objectivesPractised: 1, curriculumObjectives: 10 } as never;
    if (path.startsWith('/api/admin/students?')) return { students: [] } as never;
    if (path.startsWith('/api/admin/audit') && !path.includes('before=')) return { entries, nextBefore } as never;
    if (path.includes('before=')) return { entries: [linkChange], nextBefore: null } as never;
    return {} as never;
  });
}

describe('MEDHORA administrator change history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (user: User | null) => void)(admin);
      return vi.fn();
    });
  });

  it('shows each change with the acting adult and the time', async () => {
    mockRequests([roleChange]);
    render(<AdminPage />);

    expect(await screen.findByRole('heading', { name: 'Who changed what' })).toBeInTheDocument();
    expect(await screen.findByText('Sample Admin')).toBeInTheDocument();
    expect(screen.getByText(/role approved · role student/i)).toBeInTheDocument();
    expect(screen.getByText('someone-1')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'When' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Who' })).toBeInTheDocument();
    expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/audit');
  });

  it('falls back to the account reference when the adult has no saved name', async () => {
    mockRequests([linkChange]);
    render(<AdminPage />);

    expect(await screen.findByText('account …3a21')).toBeInTheDocument();
    expect(screen.getByText('link-77')).toBeInTheDocument();
  });

  it('asks the Worker for one kind of change when the filter changes', async () => {
    mockRequests([roleChange]);
    render(<AdminPage />);

    await screen.findByText('Sample Admin');
    fireEvent.change(screen.getByLabelText(/show/i), { target: { value: 'link' } });

    expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/audit?kind=link');
  });

  it('offers older changes when the Worker says there are more', async () => {
    mockRequests([roleChange], '2027-01-01T09:30:00.000Z');
    render(<AdminPage />);

    fireEvent.click(await screen.findByRole('button', { name: /load older changes/i }));

    expect(await screen.findByText('link-77')).toBeInTheDocument();
    expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/audit?limit=50&before=2027-01-01T09%3A30%3A00.000Z');
  });

  it('says plainly when nothing has been recorded', async () => {
    mockRequests([]);
    render(<AdminPage />);

    expect(await screen.findByText(/no changes recorded yet/i)).toBeInTheDocument();
  });
});
