import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { onAuthStateChanged, type Auth, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../src/lib/firebase';
import DonatePage from '../src/pages/DonatePage';

vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn() }));
vi.mock('../src/lib/firebase', () => ({
  getFirebaseAuth: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutMedhora: vi.fn(),
}));

const user = {
  displayName: 'Sample Grown-up',
  email: 'synthetic-grownup',
  getIdToken: vi.fn().mockResolvedValue('valid-token'),
} as unknown as User;

type Cause = {
  id: string;
  title: string;
  summary: string;
  purpose: string;
  minAmountCents: number;
  maxAmountCents: number;
  suggestedAmounts: number[];
  currency: 'SGD';
};

type Donation = {
  id: string;
  reference: string;
  causeId: string;
  causeTitle: string;
  amountCents: number;
  currency: 'SGD';
  status: 'awaiting_transfer' | 'submitted' | 'verified' | 'failed' | 'cancelled' | 'refunded';
  transferReference: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const CAUSES: Cause[] = [
  {
    id: 'keep-medhora-free',
    title: 'Keep Medhora free',
    summary: 'Hosting, sign-in and the practice engine that every learner uses.',
    purpose: 'Medhora is free for every child. Support here pays for the servers.',
    minAmountCents: 100,
    maxAmountCents: 50000,
    suggestedAmounts: [500, 1000, 2500],
    currency: 'SGD',
  },
  {
    id: 'more-practice-questions',
    title: 'More practice questions',
    summary: 'New checked questions for more topics and levels.',
    purpose: 'Support here pays for review time.',
    minAmountCents: 100,
    maxAmountCents: 50000,
    suggestedAmounts: [500, 1000, 2500],
    currency: 'SGD',
  },
];

const server = {
  canDonate: true,
  paymentsEnabled: true,
  role: 'guardian',
  causesStatus: 200,
  causesError: '',
  createStatus: 201,
  createError: '',
  donations: [] as Donation[],
  createCalls: 0,
  keysSeen: [] as string[],
};

function json(data: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => data } as Response;
}

function totals() {
  const verified = server.donations.filter((item) => item.status === 'verified');
  const open = server.donations.filter((item) => item.status === 'awaiting_transfer' || item.status === 'submitted');
  return {
    verifiedCents: verified.reduce((sum, item) => sum + item.amountCents, 0),
    verifiedCount: verified.length,
    pendingCents: open.reduce((sum, item) => sum + item.amountCents, 0),
    pendingCount: open.length,
  };
}

function makeDonation(cause: Cause, amountCents: number, idempotencyKey: string): Donation {
  const index = server.donations.length + 1;
  return {
    id: `donation-${index}`,
    reference: `MDH-ABC00${index}`,
    causeId: cause.id,
    causeTitle: cause.title,
    amountCents,
    currency: 'SGD',
    status: 'awaiting_transfer',
    transferReference: null,
    submittedAt: null,
    verifiedAt: null,
    createdAt: '2027-01-02 10:00:00',
    updatedAt: '2027-01-02 10:00:00',
    ...(idempotencyKey ? {} : {}),
  };
}

function installFetch() {
  global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.startsWith('/api/donations/causes')) {
      if (server.causesStatus !== 200) return json({ error: server.causesError || 'Failed.' }, server.causesStatus);
      return json({
        causes: server.paymentsEnabled ? CAUSES : CAUSES,
        paymentsEnabled: server.paymentsEnabled,
        canDonate: server.canDonate,
        role: server.role,
      });
    }
    if (url === '/api/donations/me') {
      return json({
        donations: server.canDonate ? server.donations : [],
        totals: server.canDonate ? totals() : { verifiedCents: 0, verifiedCount: 0, pendingCents: 0, pendingCount: 0 },
        paymentsEnabled: server.paymentsEnabled,
        canDonate: server.canDonate,
        payment: server.canDonate && server.paymentsEnabled ? { paynowNumber: '+65 0000 0000', paynowName: 'MEDHORA' } : null,
      });
    }
    if (url === '/api/donations' && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { causeId: string; amountCents: number; idempotencyKey: string };
      server.createCalls += 1;
      server.keysSeen.push(body.idempotencyKey);
      if (server.createStatus !== 201 && server.createStatus !== 200) {
        return json({ error: server.createError || 'Could not start.' }, server.createStatus);
      }
      const existing = server.donations.find((item) => (item as Donation & { key?: string }).key === body.idempotencyKey);
      if (existing) return json({ donation: existing, created: false, payment: { paynowNumber: '+65 0000 0000', paynowName: 'MEDHORA' } });
      const cause = CAUSES.find((item) => item.id === body.causeId);
      if (!cause) return json({ error: 'That support option is not available.' }, 404);
      const donation = makeDonation(cause, body.amountCents, body.idempotencyKey);
      (donation as Donation & { key?: string }).key = body.idempotencyKey;
      server.donations.push(donation);
      return json({ donation, created: true, payment: { paynowNumber: '+65 0000 0000', paynowName: 'MEDHORA' } }, 201);
    }
    const action = url.match(/^\/api\/donations\/([^/]+)\/(cancel|submitted)$/);
    if (action && method === 'POST') {
      const donation = server.donations.find((item) => item.id === action[1]);
      if (!donation) return json({ error: 'Donation not found.' }, 404);
      if (action[2] === 'cancel') {
        if (donation.status !== 'awaiting_transfer') return json({ error: 'This donation is already closed.' }, 409);
        donation.status = 'cancelled';
      } else {
        if (donation.status !== 'awaiting_transfer') return json({ error: 'This donation is already closed.' }, 409);
        donation.status = 'submitted';
        donation.submittedAt = '2027-01-02 10:05:00';
      }
      return json({ donation });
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

async function openSupportOptions() {
  const choose = await screen.findAllByRole('button', { name: 'Choose' });
  fireEvent.click(choose[0]!);
  const amount = await screen.findByRole('radio', { name: 'S$10' });
  fireEvent.click(amount);
  fireEvent.click(screen.getByRole('button', { name: 'Continue to review' }));
}

beforeEach(() => {
  server.canDonate = true;
  server.paymentsEnabled = true;
  server.role = 'guardian';
  server.causesStatus = 200;
  server.causesError = '';
  server.createStatus = 201;
  server.createError = '';
  server.donations = [];
  server.createCalls = 0;
  server.keysSeen = [];
  installFetch();
  signIn(user);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('Medhora support page', () => {
  it('walks a grown-up through choose, amount, review, confirm and the transfer note', async () => {
    render(<DonatePage />);

    expect(await screen.findByRole('heading', { name: 'Choose what you would like to support' })).toBeTruthy();
    expect(screen.getAllByText(/Supporting is voluntary/i).length).toBeGreaterThan(0);

    await openSupportOptions();

    const review = await screen.findByRole('region', { name: /Review your donation/i });
    expect(within(review).getByText(/MEDHORA · Keep Medhora free/)).toBeTruthy();
    expect(within(review).getByText('S$10.00')).toBeTruthy();
    expect(within(review).getByText(/SGD \(Singapore dollars\)/)).toBeTruthy();
    expect(within(review).getByText('Not started')).toBeTruthy();

    fireEvent.click(within(review).getByRole('button', { name: 'Confirm donation' }));

    const pending = await screen.findByRole('region', { name: /Send your transfer, then tell us/i });
    expect(within(pending).getByText(/NOT PAID YET/i)).toBeTruthy();
    expect(within(pending).getByText('+65 0000 0000')).toBeTruthy();
    expect(within(pending).getAllByText('MDH-ABC001').length).toBeGreaterThan(0);
    expect(within(pending).getByText(/never just because a button was tapped/i)).toBeTruthy();

    fireEvent.change(within(pending).getByLabelText(/Your bank reference/i), { target: { value: 'bank 9911' } });
    fireEvent.click(within(pending).getByRole('button', { name: 'I have sent the transfer' }));

    await waitFor(() => {
      expect(screen.getAllByText('Waiting for MEDHORA to check').length).toBeGreaterThan(0);
    });
    expect(server.donations[0]!.status).toBe('submitted');
  });

  it('lets the donor go back and cancel before confirming', async () => {
    render(<DonatePage />);
    await openSupportOptions();

    const review = await screen.findByRole('region', { name: /Review your donation/i });
    fireEvent.click(within(review).getByRole('button', { name: 'Go back' }));
    expect(await screen.findByRole('heading', { name: 'Keep Medhora free' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Choose what you would like to support' })).toBeTruthy();
    expect(server.donations).toHaveLength(0);
  });

  it('refuses an amount below the smallest donation', async () => {
    render(<DonatePage />);
    const choose = await screen.findAllByRole('button', { name: 'Choose' });
    fireEvent.click(choose[0]!);
    fireEvent.change(await screen.findByLabelText(/Amount in Singapore dollars/i), { target: { value: '0.50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to review' }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('Choose between S$1.00 and S$500.00'));
  });

  it('sends one donation when the confirm button is pressed twice', async () => {
    render(<DonatePage />);
    await openSupportOptions();
    const review = await screen.findByRole('region', { name: /Review your donation/i });
    const confirm = within(review).getByRole('button', { name: 'Confirm donation' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await screen.findByRole('region', { name: /Send your transfer, then tell us/i });
    expect(server.donations).toHaveLength(1);
    expect(new Set(server.keysSeen).size).toBe(1);
  });

  it('cancels a waiting donation from the record', async () => {
    server.donations = [makeDonation(CAUSES[0]!, 500, 'seed-key-0001')];
    render(<DonatePage />);
    const history = await screen.findByRole('region', { name: /Your support so far/i });
    fireEvent.click(within(history).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(server.donations[0]!.status).toBe('cancelled'));
    expect(await within(history).findByText('Cancelled')).toBeTruthy();
  });

  it('closes the waiting card when the donor cancels it', async () => {
    render(<DonatePage />);
    await openSupportOptions();
    const review = await screen.findByRole('region', { name: /Review your donation/i });
    fireEvent.click(within(review).getByRole('button', { name: 'Confirm donation' }));

    const pending = await screen.findByRole('region', { name: /Send your transfer, then tell us/i });
    fireEvent.click(within(pending).getByRole('button', { name: 'Cancel this donation' }));

    expect(await screen.findByText(/This donation is closed. No money is being collected for it./i)).toBeTruthy();
    expect(server.donations[0]!.status).toBe('cancelled');
    expect(screen.queryByRole('button', { name: 'I have sent the transfer' })).toBeNull();
  });

  it('shows the totals of received donations only', async () => {
    const verified = makeDonation(CAUSES[0]!, 2500, 'seed-key-0002');
    verified.status = 'verified';
    verified.verifiedAt = '2027-01-02 11:00:00';
    server.donations = [verified, makeDonation(CAUSES[1]!, 500, 'seed-key-0003')];
    render(<DonatePage />);
    const history = await screen.findByRole('region', { name: /Your support so far/i });
    expect(within(history).getByText('S$25.00')).toBeTruthy();
    expect(within(history).getByText('S$5.00')).toBeTruthy();
    expect(within(history).getByText('Received')).toBeTruthy();
    expect(within(history).getByText('Waiting for your transfer')).toBeTruthy();
  });

  it('shows a child the grown-up message and no way to give', async () => {
    server.canDonate = false;
    server.role = 'student';
    render(<DonatePage />);
    expect(await screen.findByRole('heading', { name: /Supporting Medhora is a grown-up choice/i })).toBeTruthy();
    expect(screen.getByText(/You never need to pay/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Choose' })).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText(/Your support so far/i)).toBeNull();
  });

  it('keeps the payment buttons closed while support is switched off', async () => {
    server.paymentsEnabled = false;
    render(<DonatePage />);
    expect(await screen.findByText(/not open for payments yet/i)).toBeTruthy();
    const choose = screen.getAllByRole('button', { name: 'Choose' });
    expect(choose.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });

  it('shows an error and a retry when the support options cannot load', async () => {
    server.causesStatus = 500;
    server.causesError = 'The support list is unavailable.';
    render(<DonatePage />);
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('The support list is unavailable.'));
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('asks a signed-out visitor to sign in', async () => {
    signIn(null);
    render(<DonatePage />);
    expect(await screen.findByRole('heading', { name: /Sign in to see the support options/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
  });
});
