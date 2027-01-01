import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Summary {
  totalCents: number;
  supporters: number;
  recent: { name: string; amountCents: number; message: string | null; at: string }[];
  currency: string;
}

const AMOUNTS = [500, 1000, 2500, 5000];

function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Donations: a demo ledger. No card is charged and no money moves. */
export function Donate(): JSX.Element {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [amount, setAmount] = useState(1000);
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    try {
      const result = await api<{ summary: Summary }>('/api/donations');
      setSummary(result.summary);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const give = async (): Promise<void> => {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      const result = await api<{ reference: string; summary: Summary }>('/api/donations', {
        method: 'POST',
        body: { name, email, amountCents: amount, message },
      });
      setSummary(result.summary);
      setNotice(`Thank you. Your reference is ${result.reference}.`);
      setMessage('');
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (!summary && !problem) return <Loading what="the donation page" />;

  return (
    <>
      <h1>Support MEDHORA</h1>
      <Card title="Where the money goes" subtitle="Practice is free for families. Donations pay for content review and video lessons.">
        {summary ? (
          <div className="row">
            <strong className="total">{money(summary.totalCents)}</strong>
            <span className="muted">
              given by {summary.supporters} {summary.supporters === 1 ? 'supporter' : 'supporters'}
            </span>
          </div>
        ) : null}
        <p className="muted">
          This page records a pledge in the demo ledger only. No card is charged and no money moves.
        </p>
      </Card>

      <Card title="Make a pledge">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void give();
          }}
        >
          <Field label="Your name" value={name} onChange={setName} />
          <Field label="Email (optional, for a receipt)" value={email} onChange={setEmail} type="email" />
          <div className="choices" role="group" aria-label="Amount">
            {AMOUNTS.map((entry) => (
              <Button key={entry} tone={amount === entry ? 'primary' : 'quiet'} onClick={() => setAmount(entry)}>
                {money(entry)}
              </Button>
            ))}
          </div>
          <Field label="A short message (optional)" value={message} onChange={setMessage} />
          {problem ? <Alert tone="bad">{problem}</Alert> : null}
          {notice ? <Alert tone="good">{notice}</Alert> : null}
          <Button type="submit" disabled={busy}>
            {busy ? 'Recording…' : `Record ${money(amount)}`}
          </Button>
        </form>
      </Card>

      {summary && summary.recent.length > 0 ? (
        <Card title="Recent supporters">
          <ul className="list">
            {summary.recent.map((entry) => (
              <li key={`${entry.name}-${entry.at}`}>
                <div className="row">
                  <strong>{entry.name}</strong>
                  <span className="pill">{money(entry.amountCents)}</span>
                </div>
                {entry.message ? <p className="muted">{entry.message}</p> : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
