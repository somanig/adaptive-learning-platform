import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest } from '../lib/api';
import { accountFirstName } from '../lib/useAdminRedirect';
import SkipLink from '../components/SkipLink';
import {
  donationStatusLabel,
  donationStatusTone,
  formatDonationDate,
  formatMoney,
} from '../lib/donationFormat';
import type { DonationStatus } from '../lib/donationsApi';
import '../styles/donations.css';

type AdminDonation = {
  id: string;
  reference: string;
  causeId: string;
  causeTitle: string;
  donorUid: string;
  amountCents: number;
  currency: 'SGD';
  status: DonationStatus;
  transferReference: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type AdminTotals = {
  verifiedCents: number;
  verifiedCount: number;
  openCents: number;
  openCount: number;
  failedCount: number;
  refundedCents: number;
  refundedCount: number;
};

type PaymentStatus = {
  paymentsEnabled: boolean;
  paynowConfigured: boolean;
  paynowNumber: string | null;
  paynowName: string | null;
};

type Reply = {
  donations: AdminDonation[];
  totals: AdminTotals;
  currency: string;
  payment?: PaymentStatus;
};

const FILTERS: { value: '' | DonationStatus; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'awaiting_transfer', label: 'Waiting for transfer' },
  { value: 'submitted', label: 'Waiting to check' },
  { value: 'verified', label: 'Received' },
  { value: 'failed', label: 'Not matched' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
];

type PendingAction = { donationId: string; decision: 'verify' | 'reject' | 'refund' };

export default function AdminDonationsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [donations, setDonations] = useState<AdminDonation[]>([]);
  const [totals, setTotals] = useState<AdminTotals | null>(null);
  const [payment, setPayment] = useState<PaymentStatus | null>(null);
  const [filter, setFilter] = useState<'' | DonationStatus>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => { setUser(next); setAuthReady(true); });
    }).catch(() => {
      if (active) {
        setError('Sign-in is not available right now. Reload the page to try again.');
        setAuthReady(true);
      }
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  const load = useCallback(async (signedIn: User, status: '' | DonationStatus) => {
    setLoading(true);
    setError('');
    try {
      const query = status ? `?status=${encodeURIComponent(status)}` : '';
      const reply = await medhoraRequest<Reply>(signedIn, `/api/admin/donations${query}`);
      setDonations(Array.isArray(reply.donations) ? reply.donations : []);
      setTotals(reply.totals ?? null);
      setPayment(reply.payment ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The donation list could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void load(user, filter);
  }, [user, filter, load]);

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch { setError('Google sign-in did not finish. Please try again.'); }
  }

  async function signOut() {
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); }
    catch { setError('Sign-out did not finish. Please try again.'); }
  }

  async function confirmAction() {
    if (!user || !pending) return;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const reply = await medhoraRequest<{ donation: AdminDonation }>(
        user,
        `/api/admin/donations/${encodeURIComponent(pending.donationId)}/${pending.decision}`,
        { method: 'POST', body: JSON.stringify({ note: note.trim() || null }) },
      );
      setMessage(`${reply.donation.reference} is now ${donationStatusLabel(reply.donation.status).toLowerCase()}.`);
      setPending(null);
      setNote('');
      await load(user, filter);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That change could not be saved.');
    } finally {
      setLoading(false);
    }
  }

  if (!authReady) return <main className="admin-shell"><p role="status">Checking secure access…</p></main>;
  if (!user) {
    return (
      <main className="admin-shell">
        <section className="admin-panel admin-auth">
          <h1>MEDHORA donations</h1>
          <p>Sign in with an enabled administrator account to check transfers.</p>
          <button className="button-primary" onClick={signIn}>Continue with Google</button>
          {error && <p role="alert">{error}</p>}
        </section>
      </main>
    );
  }
  if (error === 'Administrator access required.') {
    return (
      <main className="admin-shell">
        <section className="admin-panel admin-auth">
          <h1>Administrator access only</h1>
          <p>This account does not have the administrator role, so donation records are not available.</p>
          <button className="admin-text-button" onClick={signOut}>Sign out</button>
        </section>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <SkipLink target="admin-main" />
      <header className="admin-header">
        <a href="/" className="admin-brand">MEDHORA <span>ADMIN</span></a>
        <div>
          <a className="admin-text-button" href="/admin">Dashboard</a>
          <a className="admin-text-button" href="/admin/accounts">Accounts</a>
          <a className="admin-text-button" href="/admin/audit">Audit</a>
          <span>{accountFirstName(user)}</span>
          <button className="admin-text-button" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <main id="admin-main" tabIndex={-1}>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">VOLUNTARY SUPPORT</p>
          <h1>Donations</h1>
          <p>
            A donation is marked received only here, after the transfer is seen in the Medhora account.
            Nothing on the learner screens can mark a donation as paid.
          </p>
        </div>
      </div>

      {totals && (
        <section className="admin-stats">
          <article><span>Received</span><strong>{formatMoney(totals.verifiedCents)}</strong><small>{totals.verifiedCount} checked</small></article>
          <article><span>Waiting</span><strong>{formatMoney(totals.openCents)}</strong><small>{totals.openCount} open</small></article>
          <article><span>Not matched</span><strong>{totals.failedCount}</strong><small>transfers to review</small></article>
          <article><span>Refunded</span><strong>{formatMoney(totals.refundedCents)}</strong><small>{totals.refundedCount} refunds</small></article>
        </section>
      )}

      {payment && (
        <section
          className={payment.paymentsEnabled ? 'donation-config is-live' : 'donation-config'}
          aria-label="Donation payment status"
        >
          <div>
            <p className="eyebrow">PAYMENT STATUS</p>
            <h2>
              {payment.paymentsEnabled
                ? 'Donations are open for transfers'
                : 'Donations are switched off for donors'}
            </h2>
            <p>
              {payment.paymentsEnabled
                ? 'A grown-up account can create a donation and send a PayNow transfer. Each transfer still needs checking here before it counts as received.'
                : 'Grown-up accounts can read what each option pays for, but no donation can be created and no money can be sent.'}
            </p>
          </div>
          <dl className="donation-config-list">
            <div>
              <dt>PayNow number</dt>
              <dd>
                {payment.paynowConfigured && payment.paynowNumber
                  ? `${payment.paynowNumber}${payment.paynowName ? ` (${payment.paynowName})` : ''}`
                  : 'Not set'}
              </dd>
            </div>
            <div>
              <dt>Live switch</dt>
              <dd>{payment.paymentsEnabled ? 'DONATIONS_LIVE=1' : 'Off'}</dd>
            </div>
          </dl>
          {!payment.paymentsEnabled && (
            <p className="donation-fineprint">
              To open donations, set the Worker secrets <code>DONATION_PAYNOW_NUMBER</code> and{' '}
              <code>DONATION_PAYNOW_NAME</code>, set the variable <code>DONATIONS_LIVE</code> to{' '}
              <code>1</code>, and run migration <code>0019_donations.sql</code>. The steps are in{' '}
              <code>docs/DONATIONS.md</code>.
            </p>
          )}
        </section>
      )}

      {error && <p className="admin-error" role="alert">{error}</p>}
      {message && <p className="admin-muted" role="status">{message}</p>}

      <section className="admin-panel" style={{ maxWidth: 1240, margin: '0 auto 22px' }}>
        <div className="admin-panel-heading">
          <div><p className="eyebrow">TRANSFER CHECK</p><h2>Donation records</h2></div>
          <span>{donations.length}</span>
        </div>

        <div className="donation-filter" role="group" aria-label="Filter donations by status">
          {FILTERS.map((item) => (
            <button
              key={item.value || 'all'}
              className={filter === item.value ? 'is-selected' : ''}
              onClick={() => setFilter(item.value)}
              aria-pressed={filter === item.value}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading && <p className="admin-muted" role="status">Loading donation records…</p>}

        {!loading && donations.length === 0 && (
          <div className="admin-empty"><span>♡</span><h2>No donations here</h2><p>Nothing matches this filter yet.</p></div>
        )}

        {donations.length > 0 && (
          <div className="admin-table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Cause</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                  <th scope="col">Donor account</th>
                  <th scope="col">Transfer note</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {donations.map((donation) => (
                  <tr key={donation.id}>
                    <td>{donation.reference}</td>
                    <td>{donation.causeTitle}</td>
                    <td>{formatMoney(donation.amountCents)}</td>
                    <td>
                      <span className={`donation-status is-${donationStatusTone(donation.status)}`}>
                        {donationStatusLabel(donation.status)}
                      </span>
                    </td>
                    <td>{formatDonationDate(donation.createdAt)}</td>
                    <td><small>{donation.donorUid.slice(0, 10)}…</small></td>
                    <td>{donation.transferReference ?? '—'}</td>
                    <td>
                      <div className="donation-admin-actions">
                        {(donation.status === 'awaiting_transfer' || donation.status === 'submitted') && (
                          <>
                            <button onClick={() => { setPending({ donationId: donation.id, decision: 'verify' }); setNote(''); }}>Mark received</button>
                            <button onClick={() => { setPending({ donationId: donation.id, decision: 'reject' }); setNote(''); }}>Not matched</button>
                          </>
                        )}
                        {donation.status === 'verified' && (
                          <button onClick={() => { setPending({ donationId: donation.id, decision: 'refund' }); setNote(''); }}>Refund</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pending && (
          <section className="donation-admin-confirm" aria-label="Confirm donation change">
            <strong>
              {pending.decision === 'verify' ? 'Mark this transfer as received?'
                : pending.decision === 'reject' ? 'Mark this donation as not matched?'
                  : 'Mark this donation as refunded?'}
            </strong>
            <p>
              {pending.decision === 'verify'
                ? 'Only do this after the money is in the Medhora account.'
                : pending.decision === 'reject'
                  ? 'Say why, for the record. The donor can start a new donation.'
                  : 'Record the refund once the money has been returned.'}
            </p>
            <label className="donation-label" htmlFor="donation-admin-note">Note (kept with the record)</label>
            <input
              id="donation-admin-note"
              className="donation-input"
              value={note}
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
              placeholder={pending.decision === 'reject' ? 'Required' : 'Optional'}
            />
            <div className="donation-actions">
              <button className="button-primary" onClick={confirmAction} disabled={loading || (pending.decision === 'reject' && !note.trim())}>
                Confirm
              </button>
              <button className="donation-link-button" onClick={() => { setPending(null); setNote(''); }}>Cancel</button>
            </div>
          </section>
        )}
      </section>
      </main>
    </div>
  );
}
