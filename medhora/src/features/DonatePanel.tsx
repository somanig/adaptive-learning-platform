import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type Donation } from '../lib/featuresApi';
import './DonatePanel.css';

const AMOUNTS = [500, 1000, 2500];

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Voluntary support for Medhora. A pledge is recorded and then verified by an administrator. */
export default function DonatePanel(props: { user: User; onClose: () => void }) {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [canVerify, setCanVerify] = useState(false);
  const [amount, setAmount] = useState<number>(1000);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await featuresApi.donations(props.user);
      setDonations(data.donations);
      setCanVerify(data.canVerify);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load donations.');
    } finally {
      setLoading(false);
    }
  }, [props.user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function pledge(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await featuresApi.pledgeDonation(props.user, { amountCents: amount, note });
      setNotice(`Thank you. Your pledge ${result.donation.reference} is waiting for verification.`);
      setNote('');
      await load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not record that pledge.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(id: string) {
    setBusy(true);
    setError('');
    try {
      const result = await featuresApi.verifyDonation(props.user, id);
      setNotice(result.alreadyVerified ? 'That pledge was already verified.' : 'Pledge verified.');
      await load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not verify that pledge.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mh-donate" aria-labelledby="mh-donate-title">
      <p className="mh-eyebrow">KEEP LEARNING OPEN</p>
      <h2 id="mh-donate-title">Support Medhora</h2>
      <p className="mh-donate-intro">
        Donations are voluntary and learning stays free. No card details are collected here: a pledge is
        recorded and an administrator verifies it once the transfer arrives.
      </p>

      {error ? <p className="mh-error" role="alert">{error}</p> : null}
      {notice ? <p className="mh-donate-notice" role="status">{notice}</p> : null}

      <form className="mh-donate-form" onSubmit={pledge}>
        <fieldset>
          <legend>Amount</legend>
          <div className="mh-donate-amounts">
            {AMOUNTS.map((cents) => (
              <button
                key={cents}
                type="button"
                className={amount === cents ? 'mh-donate-amount selected' : 'mh-donate-amount'}
                aria-pressed={amount === cents}
                onClick={() => setAmount(cents)}
              >
                {money(cents)}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="mh-donate-note">
          <span>Message (optional)</span>
          <input
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Keep up the good work"
          />
        </label>
        <div className="mh-donate-actions">
          <button type="submit" className="mh-button-primary" disabled={busy}>
            {busy ? 'Saving…' : `Pledge ${money(amount)}`}
          </button>
          <button type="button" className="mh-outline-button" onClick={props.onClose}>
            Close
          </button>
        </div>
      </form>

      <h3>Pledges</h3>
      {loading ? <p className="mh-muted">Loading pledges…</p> : null}
      {!loading && donations.length === 0 ? (
        <p className="mh-muted">No pledges yet. Learning stays free either way.</p>
      ) : null}
      <ul className="mh-donate-list">
        {donations.map((donation) => (
          <li key={donation.id}>
            <div>
              <strong>{money(donation.amountCents)}</strong>
              <small>
                {donation.reference} · {donation.status === 'verified' ? 'Verified' : 'Waiting for verification'}
              </small>
              {donation.note ? <p>{donation.note}</p> : null}
            </div>
            {canVerify && donation.status !== 'verified' ? (
              <button type="button" className="mh-outline-button" disabled={busy} onClick={() => verify(donation.id)}>
                Verify
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
