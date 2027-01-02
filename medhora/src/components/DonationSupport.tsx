import { useMemo, useState } from 'react';
import {
  cancelDonationRequest,
  createDonationRequest,
  markDonationSent,
  newIdempotencyKey,
  type Donation,
  type DonationCause,
  type PaymentDetails,
} from '../lib/donationsApi';
import {
  donationStatusLabel,
  formatAmountChoice,
  formatMoney,
  parseAmountToCents,
} from '../lib/donationFormat';
import type { User } from 'firebase/auth';

type Props = {
  user: User;
  causes: DonationCause[];
  donations: Donation[];
  canDonate: boolean;
  paymentsEnabled: boolean;
  payment: PaymentDetails | null;
  onChanged: (donation: Donation) => void;
};

type Step = 'choose' | 'amount' | 'review' | 'pending';

function recipientLine(cause: DonationCause | null) {
  return cause ? `MEDHORA · ${cause.title}` : 'MEDHORA';
}

function closedMessage(status: Donation['status']): string {
  if (status === 'verified') return 'Thank you. Medhora has received this donation, and it is included in your totals below.';
  if (status === 'refunded') return 'This donation was refunded. No money is being kept for it.';
  if (status === 'failed') return 'Medhora could not match this transfer, so it is not counted. You can start again, or contact the team with your reference.';
  return 'This donation is closed. No money is being collected for it.';
}

export default function DonationSupport({ user, causes, donations, canDonate, paymentsEnabled, payment, onChanged }: Props) {
  const [step, setStep] = useState<Step>('choose');
  const [causeId, setCauseId] = useState('');
  const [amountMode, setAmountMode] = useState<'suggested' | 'custom'>('suggested');
  const [amountCents, setAmountCents] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [activeId, setActiveId] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cause = useMemo(() => causes.find((item) => item.id === causeId) ?? null, [causes, causeId]);
  const active = useMemo(() => donations.find((item) => item.id === activeId) ?? null, [donations, activeId]);

  if (!canDonate) {
    return (
      <section className="donation-card donation-grownup" aria-labelledby="donation-grownup-title">
        <span className="donation-badge">FOR GROWN-UPS</span>
        <h2 id="donation-grownup-title">Supporting Medhora is a grown-up choice</h2>
        <p>
          Learning on Medhora is free for you. You never need to pay, and nothing here changes your
          points, levels or lessons. If a grown-up in your family wants to help keep Medhora free,
          they can sign in with their own account.
        </p>
        <ul className="donation-cause-readonly">
          {causes.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.summary}</span>
            </li>
          ))}
        </ul>
        <p className="donation-fineprint">No amount is shown here on purpose. There is nothing to buy.</p>
      </section>
    );
  }

  function startOver() {
    setStep('choose');
    setCauseId('');
    setAmountMode('suggested');
    setAmountCents(null);
    setCustomAmount('');
    setActiveId('');
    setTransferReference('');
    setError('');
    setIdempotencyKey(newIdempotencyKey());
  }

  function chooseCause(nextCauseId: string) {
    setCauseId(nextCauseId);
    setAmountMode('suggested');
    setAmountCents(null);
    setCustomAmount('');
    setError('');
    setStep('amount');
  }

  function chooseCustom(value: string) {
    setAmountMode('custom');
    setCustomAmount(value);
    setAmountCents(parseAmountToCents(value));
  }

  const chosenAmount = amountCents;

  function goToReview() {
    if (!cause || chosenAmount === null) {
      setError('Choose an amount first.');
      return;
    }
    if (chosenAmount < cause.minAmountCents || chosenAmount > cause.maxAmountCents) {
      setError(`Choose between ${formatMoney(cause.minAmountCents)} and ${formatMoney(cause.maxAmountCents)}.`);
      return;
    }
    setError('');
    setStep('review');
  }

  async function confirm() {
    if (!cause || chosenAmount === null) return;
    setBusy(true);
    setError('');
    try {
      const reply = await createDonationRequest(user, {
        causeId: cause.id,
        amountCents: chosenAmount,
        idempotencyKey,
      });
      setActiveId(reply.donation.id);
      onChanged(reply.donation);
      setStep('pending');
    } catch (cause_) {
      setError(cause_ instanceof Error ? cause_.message : 'The donation could not be started.');
    } finally {
      setBusy(false);
    }
  }

  async function markSent() {
    if (!active) return;
    setBusy(true);
    setError('');
    try {
      const reply = await markDonationSent(user, active.id, transferReference);
      onChanged(reply.donation);
    } catch (cause_) {
      setError(cause_ instanceof Error ? cause_.message : 'We could not save that. Your donation is unchanged.');
    } finally {
      setBusy(false);
    }
  }

  async function cancelActive() {
    if (!active) return;
    setBusy(true);
    setError('');
    try {
      const reply = await cancelDonationRequest(user, active.id);
      onChanged(reply.donation);
    } catch (cause_) {
      setError(cause_ instanceof Error ? cause_.message : 'The donation could not be cancelled.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'pending' && active) {
    const open = active.status === 'awaiting_transfer';
    const sent = active.status === 'submitted';
    return (
      <section className="donation-card" aria-labelledby="donation-pending-title">
        <span className="donation-badge">{open ? 'STEP 4 OF 4 · NOT PAID YET' : 'DONATION UPDATE'}</span>
        <h2 id="donation-pending-title">
          {open ? 'Send your transfer, then tell us' : donationStatusLabel(active.status)}
        </h2>
        <dl className="donation-summary">
          <div><dt>Goes to</dt><dd>{active.causeTitle ? `MEDHORA · ${active.causeTitle}` : 'MEDHORA'}</dd></div>
          <div><dt>Amount</dt><dd>{formatMoney(active.amountCents)} SGD</dd></div>
          <div><dt>Reference</dt><dd>{active.reference}</dd></div>
          <div><dt>Status</dt><dd>{donationStatusLabel(active.status)}</dd></div>
        </dl>

        {open && payment && (
          <div className="donation-paynow">
            <strong>Pay by PayNow</strong>
            <p>Send {formatMoney(active.amountCents)} to <b>{payment.paynowNumber}</b>
              {payment.paynowName ? ` (${payment.paynowName})` : ''} and put <b>{active.reference}</b> in the reference.</p>
            <p className="donation-fineprint">
              A person at Medhora checks each transfer by hand. This donation only shows as received after
              that check, never just because a button was tapped.
            </p>
          </div>
        )}
        {open && !payment && (
          <p className="donation-warning" role="status">
            Payment details are not set up yet, so no money can be sent for this donation. You can cancel it below.
          </p>
        )}

        {open && (
          <>
            <label className="donation-label" htmlFor="donation-transfer-reference">
              Your bank reference (optional)
            </label>
            <input
              id="donation-transfer-reference"
              className="donation-input"
              value={transferReference}
              maxLength={60}
              onChange={(event) => setTransferReference(event.target.value)}
              placeholder="For example, the last 4 digits you used"
            />
            <div className="donation-actions">
              <button className="button-primary" onClick={markSent} disabled={busy}>
                {busy ? 'Saving…' : 'I have sent the transfer'}
              </button>
              <button className="donation-link-button" onClick={cancelActive} disabled={busy}>
                Cancel this donation
              </button>
            </div>
          </>
        )}

        {sent && (
          <p className="donation-note" role="status">
            Thank you. Medhora will check the transfer and this page will show “Received” when it is confirmed.
            Nothing else is needed from you.
          </p>
        )}
        {!open && !sent && (
          <p className="donation-note" role="status">{closedMessage(active.status)}</p>
        )}

        {error && <p className="donation-error" role="alert">{error}</p>}
        <button className="donation-link-button" onClick={startOver}>Start again</button>
      </section>
    );
  }

  if (step === 'review' && cause && chosenAmount !== null) {
    return (
      <section className="donation-card" aria-labelledby="donation-review-title">
        <span className="donation-badge">STEP 3 OF 4 · CHECK BEFORE YOU CONFIRM</span>
        <h2 id="donation-review-title">Review your donation</h2>
        <dl className="donation-summary">
          <div><dt>Goes to</dt><dd>{recipientLine(cause)}</dd></div>
          <div><dt>Amount</dt><dd>{formatMoney(chosenAmount)}</dd></div>
          <div><dt>Currency</dt><dd>SGD (Singapore dollars)</dd></div>
          <div><dt>Payment status</dt><dd>Not started</dd></div>
        </dl>
        <p className="donation-note">
          Confirming only creates a record and a payment reference. No money moves until you send it yourself,
          and you can cancel before you send it.
        </p>
        {error && <p className="donation-error" role="alert">{error}</p>}
        <div className="donation-actions">
          <button className="button-primary" onClick={confirm} disabled={busy}>
            {busy ? 'Creating…' : 'Confirm donation'}
          </button>
          <button className="donation-link-button" onClick={() => { setError(''); setStep('amount'); }} disabled={busy}>
            Go back
          </button>
        </div>
      </section>
    );
  }

  if (step === 'amount' && cause) {
    return (
      <section className="donation-card" aria-labelledby="donation-amount-title">
        <span className="donation-badge">STEP 2 OF 4 · CHOOSE AN AMOUNT</span>
        <h2 id="donation-amount-title">{cause.title}</h2>
        <p>{cause.purpose}</p>
        <fieldset className="donation-amounts">
          <legend>How much would you like to give?</legend>
          {cause.suggestedAmounts.map((cents) => (
            <label key={cents} className={amountMode === 'suggested' && chosenAmount === cents ? 'is-selected' : ''}>
              <input
                type="radio"
                name="donation-amount"
                value={cents}
                checked={amountMode === 'suggested' && chosenAmount === cents}
                onChange={() => { setAmountMode('suggested'); setCustomAmount(''); setAmountCents(cents); setError(''); }}
              />
              {formatAmountChoice(cents)}
            </label>
          ))}
          <label className={amountMode === 'custom' ? 'is-selected' : ''}>
            <input
              type="radio"
              name="donation-amount"
              value="custom"
              checked={amountMode === 'custom'}
              onChange={() => { setAmountMode('custom'); setAmountCents(parseAmountToCents(customAmount)); }}
            />
            Another amount
          </label>
        </fieldset>
        <label className="donation-label" htmlFor="donation-custom-amount">
          Amount in Singapore dollars
        </label>
        <input
          id="donation-custom-amount"
          className="donation-input"
          inputMode="decimal"
          value={customAmount}
          onChange={(event) => chooseCustom(event.target.value)}
          placeholder={`${formatMoney(cause.minAmountCents)} to ${formatMoney(cause.maxAmountCents)}`}
        />
        <p className="donation-fineprint">
          Between {formatMoney(cause.minAmountCents)} and {formatMoney(cause.maxAmountCents)}. You can stop at any time.
        </p>
        {error && <p className="donation-error" role="alert">{error}</p>}
        <div className="donation-actions">
          <button className="button-primary" onClick={goToReview} disabled={chosenAmount === null}>
            Continue to review
          </button>
          <button className="donation-link-button" onClick={() => { setError(''); setStep('choose'); }}>Cancel</button>
        </div>
      </section>
    );
  }

  return (
    <section className="donation-card" aria-labelledby="donation-choose-title">
      <span className="donation-badge">STEP 1 OF 4 · WHAT YOU ARE SUPPORTING</span>
      <h2 id="donation-choose-title">Choose what you would like to support</h2>
      <p>
        Supporting is voluntary. Medhora stays free for every learner whether or not anyone supports it,
        and there are no rewards, ranks or extras for giving.
      </p>
      {!paymentsEnabled && (
        <p className="donation-warning" role="status">
          Supporting Medhora is not open for payments yet. You can read what each option pays for, but no
          donation can be started and nothing can be charged.
        </p>
      )}
      <ul className="donation-cause-list">
        {causes.map((item) => (
          <li key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <p>{item.summary}</p>
              <p className="donation-fineprint">{item.purpose}</p>
            </div>
            <button
              className="donation-choice-button"
              onClick={() => chooseCause(item.id)}
              disabled={!paymentsEnabled}
            >
              Choose
            </button>
          </li>
        ))}
      </ul>
      {causes.length === 0 && <p className="donation-note">There is nothing to support here right now.</p>}
    </section>
  );
}
