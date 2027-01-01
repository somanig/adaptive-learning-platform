import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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

// Made-up ids and times only. No learner names, emails or answers.
const changes = [
  { id: 'release:release-1', family: 'release' as const, action: 'release', actor: 'admin-1', target: 'topic-a', at: '2026-12-31T10:05:00.000Z' },
  { id: 'enrollment:learner-a', family: 'role' as const, action: 'user.role_assigned', actor: 'admin-1', target: 'learner-a', at: '2026-12-31T10:01:00.000Z' },
  { id: 'link:link-1', family: 'link' as const, action: 'guardian.link_created', actor: 'guardian-1', target: 'learner-a', at: '2026-12-30T09:00:00.000Z' },
];

describe('MEDHORA administrator change history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
    vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
      if (typeof callback === 'function') (callback as (user: User | null) => void)(admin);
      return vi.fn();
    });
    vi.mocked(medhoraRequest).mockImplementation(async (_user, path) => {
      if (path === '/api/admin/summary') return overview as never;
      if (path.startsWith('/api/admin/students?')) return { students: [] } as never;
      if (path === '/api/enrollments') return { requests: [] } as never;
      if (path === '/api/admin/audit?family=all') return { changes } as never;
      if (path === '/api/admin/audit?family=release') return { changes: changes.filter((change) => change.family === 'release') } as never;
      if (path === '/api/admin/audit?family=report') return { changes: [] } as never;
      return {} as never;
    });
  });

  it('shows each change with its actor and time', async () => {
    render(<AdminPage />);
    expect(await screen.findByRole('heading', { name: 'Audit trail' })).toBeInTheDocument();

    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0] as HTMLElement).getByText('Topic released')).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText('admin-1')).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText('Role assigned')).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText('learner-a')).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText('Child linked')).toBeInTheDocument();

    const time = within(rows[0] as HTMLElement).getByText(/2026|12\/|31\/|30\//);
    expect(time).toHaveAttribute('dateTime', '2026-12-31T10:05:00.000Z');
    expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/audit?family=all');
  });

  it('filters the history by kind and explains an empty family', async () => {
    render(<AdminPage />);
    await screen.findByRole('heading', { name: 'Audit trail' });

    fireEvent.click(screen.getByRole('button', { name: 'Releases' }));
    expect(medhoraRequest).toHaveBeenCalledWith(admin, '/api/admin/audit?family=release');
    expect(await screen.findByRole('button', { name: 'Releases' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Reports' }));
    expect(await screen.findByText('No report changes recorded yet.')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('keeps the dashboard when only the change history fails', async () => {
    const base = vi.mocked(medhoraRequest).getMockImplementation();
    vi.mocked(medhoraRequest).mockImplementation(async (user, path, init) => {
      if (path.startsWith('/api/admin/audit')) throw new Error('Change history is unavailable.');
      return base ? base(user, path, init) : ({} as never);
    });
    render(<AdminPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Change history is unavailable.');
    expect(screen.getByRole('heading', { name: 'Administrator dashboard' })).toBeInTheDocument();
    expect(await screen.findByText('25')).toBeInTheDocument();
  });
});
