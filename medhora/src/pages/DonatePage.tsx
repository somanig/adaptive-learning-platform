import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import {
  loadDonationCauses,
  loadDonationHistory,
  type Donation,
  type DonationCause,
  type DonorTotals,
  type PaymentDetails,
} from '../lib/donationsApi';
import DonationSupport from '../components/DonationSupport';
import DonationHistory from '../components/DonationHistory';
import SkipLink from '../components/SkipLink';
import '../styles/donations.css';

const EMPTY_TOTALS: DonorTotals = { verifiedCents: 0, verifiedCount: 0, pendingCents: 0, pendingCount: 0 };

export default function DonatePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [causes, setCauses] = useState<DonationCause[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [totals, setTotals] = useState<DonorTotals>(EMPTY_TOTALS);
  const [canDonate, setCanDonate] = useState(false);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  const [payment, setPayment] = useState<PaymentDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const load = useCallback(async (signedIn: User) => {
    setLoading(true);
    setError('');
    try {
      const [causesReply, historyReply] = await Promise.all([
        loadDonationCauses(signedIn),
        loadDonationHistory(signedIn),
      ]);
      setCauses(Array.isArray(causesReply.causes) ? causesReply.causes : []);
      setCanDonate(Boolean(causesReply.canDonate));
      setPaymentsEnabled(Boolean(causesReply.paymentsEnabled));
      setDonations(Array.isArray(historyReply.donations) ? historyReply.donations : []);
      setTotals(historyReply.totals ?? EMPTY_TOTALS);
      setPayment(historyReply.payment ?? null);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'The support page could not load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setCauses([]);
      setDonations([]);
      setTotals(EMPTY_TOTALS);
      return;
    }
    void load(user);
  }, [user, load]);

  const refreshHistory = useCallback(async () => {
    if (!user) return;
    try {
      const reply = await loadDonationHistory(user);
      setDonations(Array.isArray(reply.donations) ? reply.donations : []);
      setTotals(reply.totals ?? EMPTY_TOTALS);
      setPayment(reply.payment ?? null);
    } catch {
      // The flow already showed its own result; a stale total is better than a
      // second error on top of it.
    }
  }, [user]);

  const handleChanged = useCallback((donation: Donation) => {
    setDonations((previous) => {
      const next = previous.filter((item) => item.id !== donation.id);
      return [donation, ...next];
    });
    void refreshHistory();
  }, [refreshHistory]);

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch { setError('Google sign-in did not finish. Please try again.'); }
  }

  async function signOut() {
    if (!user) return;
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); }
    catch { setError('Sign-out did not finish. Please try again.'); }
  }

  return (
    <div className="donation-page">
      <SkipLink target="donation-main" />
      <header className="donation-header">
        <a className="donation-brand" href="/">MEDHORA <span>SUPPORT</span></a>
        <div className="donation-header-actions">
          <a className="donation-link" href="/practice">Back to learning</a>
          {user && <button className="donation-link-button" onClick={signOut}>Sign out</button>}
        </div>
      </header>

      <main id="donation-main" tabIndex={-1}>
      <section className="donation-intro">
        <p className="eyebrow">KEEP LEARNING OPEN</p>
        <h1>Support Medhora</h1>
        <p>
          Medhora is free for every learner. Supporting is voluntary, it is for grown-ups, and it never
          changes a child’s lessons, points or progress. There are no ranks, badges or rewards for giving.
        </p>
        <ul className="donation-promises">
          <li>You can stop at any time before you send money.</li>
          <li>No card or bank details are ever typed into Medhora.</li>
          <li>A donation is only marked received after a person checks the transfer.</li>
        </ul>
      </section>

      {!authReady && <p className="donation-note" role="status">Checking sign-in…</p>}

      {authReady && !user && (
        <section className="donation-card">
          <h2>Sign in to see the support options</h2>
          <p>
            Support records are tied to a signed-in account, so Medhora can show you your own record and
            nothing else. Use the same Google sign-in as the rest of Medhora.
          </p>
          <button className="button-primary" onClick={signIn}>Continue with Google</button>
        </section>
      )}

      {error && <p className="donation-error" role="alert">{error}</p>}

      {user && loading && <p className="donation-note" role="status">Loading the support options…</p>}

      {user && !loading && !error && (
        <>
          <DonationSupport
            user={user}
            causes={causes}
            donations={donations}
            canDonate={canDonate}
            paymentsEnabled={paymentsEnabled}
            payment={payment}
            onChanged={handleChanged}
          />
          {canDonate && (
            <DonationHistory user={user} donations={donations} totals={totals} onChanged={handleChanged} />
          )}
        </>
      )}

      {user && !loading && error && (
        <button className="button-primary" onClick={() => void load(user)}>Try again</button>
      )}

      <p className="donation-fineprint donation-footer-note">
        Questions about a transfer? Contact the Medhora team with your reference. Never send card numbers,
        passwords or bank login details to anyone.
      </p>
      </main>
    </div>
  );
}
