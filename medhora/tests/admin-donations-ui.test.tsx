import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import AdminDonationsPage from '../src/pages/AdminDonationsPage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const adminUser = {
  displayName: 'Sample Admin',
  email: 'synthetic-admin',
  getIdToken: vi.fn().mockResolvedValue('admin-token'),
} as unknown as User;

type Status = 'awaiting_transfer' | 'submitted' | 'verified' | 'failed' | 'cancelled' | 'refunded';

type Row = {
  id: string;
  reference: string;
  causeId: string;
  causeTitle: string;
  donorUid: string;
  amountCents: number;
  currency: 'SGD';
  status: Status;
  transferReference: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const server = {
  rows: [] as Row[],
  listStatus: 200,
  listError: '',
  actions: [] as { id: string; decision: string; note: string | null }[],
  payment: {
    paymentsEnabled: true,
    paynowConfigured: true,
    paynowNumber: '+65 8000 0000',
    paynowName: 'MEDHORA',
  } as {
    paymentsEnabled: boolean;
    paynowConfigured: boolean;
    paynowNumber: string | null;
    paynowName: string | null;
  },
};

function json(data: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => data } as Response;
}

function totals() {
  const sum = (list: Row[]) => list.reduce((total, row) => total + row.amountCents, 0);
  const verified = server.rows.filter((row) => row.status === 'verified');
  const open = server.rows.filter((row) => row.status === 'awaiting_transfer' || row.status === 'submitted');
  const refunded = server.rows.filter((row) => row.status === 'refunded');
  return {
    verifiedCents: sum(verified),
    verifiedCount: verified.length,
    openCents: sum(open),
    openCount: open.length,
    failedCount: server.rows.filter((row) => row.status === 'failed').length,
    refundedCents: sum(refunded),
    refundedCount: refunded.length,
  };
}

function row(overrides: Partial<Row> = {}): Row {
  return {
    id: 'donation-1',
    reference: 'MDH-XYZ123',
    causeId: 'keep-medhora-free',
    causeTitle: 'Keep Medhora free',
    donorUid: 'guardian-123456789',
    amountCents: 1000,
    currency: 'SGD',
    status: 'submitted',
    transferReference: 'bank 4455',
    submittedAt: '2027-01-02 10:05:00',
    verifiedAt: null,
    createdAt: '2027-01-02 10:00:00',
    updatedAt: '2027-01-02 10:05:00',
    ...overrides,
  };
}

function installFetch() {
  global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    if (url === '/api/admin/donations' || url.startsWith('/api/admin/donations?')) {
      if (server.listStatus !== 200) return json({ error: server.listError || 'Failed.' }, server.listStatus);
      const status = new URL(`https://medhora.test${url}`).searchParams.get('status');
      const rows = status ? server.rows.filter((item) => item.status === status) : server.rows;
      return json({ donations: rows, totals: totals(), currency: 'SGD', payment: server.payment });
    }
    const action = url.match(/^\/api\/admin\/donations\/([^/]+)\/(verify|reject|refund)$/);
    if (action && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { note?: string | null };
      server.actions.push({ id: action[1]!, decision: action[2]!, note: body.note ?? null });
      const target = server.rows.find((item) => item.id === action[1]);
      if (!target) return json({ error: 'Donation not found.' }, 404);
      target.status = action[2] === 'verify' ? 'verified' : action[2] === 'reject' ? 'failed' : 'refunded';
      if (target.status === 'verified') target.verifiedAt = '2027-01-02 12:00:00';
      return json({ donation: target });
    }
    return json({ error: 'Not found.' }, 404);
  }) as unknown as typeof fetch;
}

function signIn(next: User | null) {
  vi.mocked(getFirebaseAuth).mockResolvedValue({} as Auth);
  vi.mocked(onAuthStateChanged).mockImplementation((_auth, callback) => {
    (callback as (nextUser: User | null) => void)(next);
    return vi.fn();
  });
}

beforeEach(() => {
  server.rows = [row()];
  server.listStatus = 200;
  server.listError = '';
  server.actions = [];
  server.payment = {
    paymentsEnabled: true,
    paynowConfigured: true,
    paynowNumber: '+65 8000 0000',
    paynowName: 'MEDHORA',
  };
  installFetch();
  signIn(adminUser);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('Admin donations page', () => {
  it('shows the live switch and the payee number the donors will see', async () => {
    render(<AdminDonationsPage />);

    const status = await screen.findByRole('region', { name: 'Donation payment status' });
    expect(within(status).getByText('Donations are open for transfers')).toBeTruthy();
    expect(within(status).getByText('+65 8000 0000 (MEDHORA)')).toBeTruthy();
    expect(within(status).queryByText(/Donations are switched off/i)).toBeNull();
  });

  it('says donations are switched off and how to open them', async () => {
    server.payment = {
      paymentsEnabled: false,
      paynowConfigured: false,
      paynowNumber: null,
      paynowName: null,
    };
    render(<AdminDonationsPage />);

    const status = await screen.findByRole('region', { name: 'Donation payment status' });
    expect(within(status).getByText('Donations are switched off for donors')).toBeTruthy();
    expect(within(status).getByText('Not set')).toBeTruthy();
    expect(within(status).getByText(/DONATION_PAYNOW_NUMBER/)).toBeTruthy();
    expect(within(status).getByText(/0019_donations\.sql/)).toBeTruthy();
  });

  it('marks a transfer as received only after the administrator confirms', async () => {
    render(<AdminDonationsPage />);

    expect(await screen.findByRole('cell', { name: 'MDH-XYZ123' })).toBeTruthy();
    expect(within(screen.getByRole('table')).getByText('S$10.00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Mark received' }));
    const confirmPanel = screen.getByRole('region', { name: 'Confirm donation change' });
    expect(within(confirmPanel).getByText(/Only do this after the money is in the Medhora account/i)).toBeTruthy();
    fireEvent.change(within(confirmPanel).getByLabelText(/Note/i), { target: { value: 'Seen in the bank statement' } });
    fireEvent.click(within(confirmPanel).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(server.rows[0]!.status).toBe('verified'));
    expect(server.actions).toEqual([{ id: 'donation-1', decision: 'verify', note: 'Seen in the bank statement' }]);
    expect(await screen.findByRole('cell', { name: 'Received' })).toBeTruthy();
    expect(screen.getByText(/MDH-XYZ123 is now received/i)).toBeTruthy();
  });

  it('needs a note before a donation can be marked as not matched', async () => {
    render(<AdminDonationsPage />);
    await screen.findByRole('cell', { name: 'MDH-XYZ123' });

    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: 'Not matched' }));
    const confirmPanel = screen.getByRole('region', { name: 'Confirm donation change' });
    const confirm = within(confirmPanel).getByRole('button', { name: 'Confirm' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);

    fireEvent.change(within(confirmPanel).getByLabelText(/Note/i), { target: { value: 'No transfer found' } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);

    await waitFor(() => expect(server.rows[0]!.status).toBe('failed'));
    expect(await screen.findByRole('cell', { name: 'Not matched' })).toBeTruthy();
  });

  it('offers a refund only for a received donation', async () => {
    server.rows = [row({ status: 'verified', verifiedAt: '2027-01-02 12:00:00' })];
    render(<AdminDonationsPage />);
    await screen.findByRole('cell', { name: 'MDH-XYZ123' });

    expect(within(screen.getByRole('table')).queryByRole('button', { name: 'Mark received' })).toBeNull();
    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: 'Refund' }));
    const confirmPanel = screen.getByRole('region', { name: 'Confirm donation change' });
    fireEvent.change(within(confirmPanel).getByLabelText(/Note/i), { target: { value: 'Returned by bank transfer' } });
    fireEvent.click(within(confirmPanel).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(server.rows[0]!.status).toBe('refunded'));
    expect(await screen.findByRole('cell', { name: 'Refunded' })).toBeTruthy();
  });

  it('filters the list by status', async () => {
    server.rows = [row(), row({ id: 'donation-2', reference: 'MDH-QRS456', status: 'verified' })];
    render(<AdminDonationsPage />);
    await screen.findByRole('cell', { name: 'MDH-QRS456' });

    fireEvent.click(screen.getByRole('button', { name: 'Waiting to check' }));
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'MDH-QRS456' })).toBeNull());
    expect(screen.getByRole('cell', { name: 'MDH-XYZ123' })).toBeTruthy();
  });

  it('keeps the records away from a non-administrator', async () => {
    server.listStatus = 403;
    server.listError = 'Administrator access required.';
    render(<AdminDonationsPage />);
    expect(await screen.findByRole('heading', { name: 'Administrator access only' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('asks a signed-out visitor to sign in', async () => {
    signIn(null);
    render(<AdminDonationsPage />);
    expect(await screen.findByRole('heading', { name: 'MEDHORA donations' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
  });
});
