import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  cancelDonationRequest,
  markDonationSent,
  type Donation,
  type DonorTotals,
} from '../lib/donationsApi';
import {
  donationStatusLabel,
  donationStatusTone,
  formatDonationDate,
  formatMoney,
} from '../lib/donationFormat';

type Props = {
  user: User;
  donations: Donation[];
  totals: DonorTotals;
  onChanged: (donation: Donation) => void;
};

export default function DonationHistory({ user, donations, totals, onChanged }: Props) {
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function act(donation: Donation, action: 'cancel' | 'sent') {
    setBusyId(donation.id);
    setError('');
    try {
      const reply = action === 'cancel'
        ? await cancelDonationRequest(user, donation.id)
        : await markDonationSent(user, donation.id, '');
      onChanged(reply.donation);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That change could not be saved.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="donation-card donation-history" aria-labelledby="donation-history-title">
      <span className="donation-badge">YOUR RECORD</span>
      <h2 id="donation-history-title">Your support so far</h2>

      <div className="donation-totals">
        <article>
          <span>Received by Medhora</span>
          <strong>{formatMoney(totals.verifiedCents)}</strong>
          <small>
            {totals.verifiedCount === 1 ? '1 donation checked' : `${totals.verifiedCount} donations checked`}
          </small>
        </article>
        <article>
          <span>Waiting to be checked</span>
          <strong>{formatMoney(totals.pendingCents)}</strong>
          <small>
            {totals.pendingCount === 1 ? '1 donation open' : `${totals.pendingCount} donations open`}
          </small>
        </article>
      </div>

      {error && <p className="donation-error" role="alert">{error}</p>}

      {donations.length === 0 ? (
        <p className="donation-note">
          You have not started a donation. That is completely fine: Medhora stays free either way.
        </p>
      ) : (
        <ul className="donation-history-list">
          {donations.map((donation) => (
            <li key={donation.id}>
              <div className="donation-history-main">
                <strong>{donation.causeTitle || 'Medhora support'}</strong>
                <small>
                  {formatMoney(donation.amountCents)} SGD · {donation.reference}
                  {donation.createdAt ? ` · ${formatDonationDate(donation.createdAt)}` : ''}
                </small>
                {donation.transferReference && <small>Your reference: {donation.transferReference}</small>}
              </div>
              <span className={`donation-status is-${donationStatusTone(donation.status)}`}>
                {donationStatusLabel(donation.status)}
              </span>
              {donation.status === 'awaiting_transfer' && (
                <div className="donation-history-actions">
                  <button
                    className="donation-link-button"
                    onClick={() => act(donation, 'sent')}
                    disabled={busyId === donation.id}
                  >
                    I have sent it
                  </button>
                  <button
                    className="donation-link-button"
                    onClick={() => act(donation, 'cancel')}
                    disabled={busyId === donation.id}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="donation-fineprint">
        A donation shows as received only after a person at Medhora checks the transfer. Totals count
        checked donations only.
      </p>
    </section>
  );
}
