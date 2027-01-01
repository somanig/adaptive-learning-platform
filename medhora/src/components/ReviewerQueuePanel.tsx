import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';

const DIMENSIONS = ['curriculum', 'mathematics', 'hintSafety'] as const;

type ReviewDecision = { dimension: string; uid: string; decision: string; note: string };
type ReviewQuestion = {
  prompt?: string;
  answer?: string;
  workedSolution?: string;
  hintLadder?: Record<string, string>;
  options?: { id: string; label: string }[];
};
type ReviewPage = {
  question: ReviewQuestion;
  objective: Record<string, unknown>;
  digest: string;
  total: number;
  released: boolean;
  decisions: ReviewDecision[];
};

export default function ReviewerQueuePanel({ user, topicId, role }: {
  user: User;
  topicId: string;
  role: 'reviewer' | 'admin';
}) {
  const [dimension, setDimension] = useState<string>('curriculum');
  const [page, setPage] = useState<ReviewPage | null>(null);
  const [ordinal, setOrdinal] = useState(0);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Request failed.'); }
    finally { setBusy(false); }
  };

  async function loadReview(n: number, id = topicId) {
    if (!id) { setPage(null); return; }
    const data = await medhoraRequest<ReviewPage>(user, '/api/review/' + encodeURIComponent(id) + '?ordinal=' + n);
    setPage(data); setOrdinal(n); setNote('');
  }

  useEffect(() => {
    void run(async () => { await loadReview(0, topicId); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId, user]);

  async function nextInQueue() {
    await run(async () => {
      const queue = await medhoraRequest<{ nextOrdinal: number | null; remaining: number }>(
        user, '/api/review-queue/' + encodeURIComponent(topicId) + '?dimension=' + encodeURIComponent(dimension));
      if (queue.nextOrdinal === null) {
        setMessage('Review queue is clear for this area in this topic.');
        return;
      }
      await loadReview(queue.nextOrdinal);
      setMessage(`Review queue: ${queue.remaining} question(s) still need your ${dimension} review, including this one.`);
    });
  }

  async function saveReview(decision: string) {
    if (!page) return;
    const questionId = (page.question as { questionId?: string }).questionId;
    if (!questionId) { setError('This question has no question id in its review record.'); return; }
    await run(async () => {
      await medhoraRequest(user, '/api/review/' + encodeURIComponent(topicId) + '/' + encodeURIComponent(questionId), {
        method: 'POST',
        body: JSON.stringify({ dimension, decision, note, digest: page.digest }),
      });
      await loadReview(ordinal);
      setMessage('Review saved.');
    });
  }

  async function publishTopic() {
    if (!page) return;
    if (!window.confirm('Release this fully reviewed topic?')) return;
    await run(async () => {
      await medhoraRequest(user, '/api/release/' + encodeURIComponent(topicId), {
        method: 'POST', body: JSON.stringify({ digest: page.digest }),
      });
      await loadReview(ordinal);
      setMessage('Topic released.');
    });
  }

  async function withdrawTopic() {
    const reason = note.trim() || window.prompt('Reason for withdrawing this topic:') || '';
    if (!reason.trim()) return;
    await run(async () => {
      await medhoraRequest(user, '/api/withdraw/' + encodeURIComponent(topicId), {
        method: 'POST', body: JSON.stringify({ note: reason }),
      });
      await loadReview(ordinal);
      setMessage('Topic withdrawn.');
    });
  }

  return <section className="admin-panel">
    <h2>Reviewer queue and review decisions</h2>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
      <label>Review area <select value={dimension} onChange={(event) => setDimension(event.target.value)}>
        {DIMENSIONS.map((item) => <option key={item} value={item}>{item}</option>)}
      </select></label>
      <button className="button-primary" disabled={busy || !topicId} onClick={() => void nextInQueue()}>Next needing my review</button>
    </div>
    {page && <article style={{ marginTop: 14 }}>
      <h3>Review {ordinal + 1} of {page.total}</h3>
      <p>{page.question.prompt}</p>
      {page.question.options && page.question.options.length > 0 && <ul>{page.question.options.map((option) => <li key={option.id}>{option.id} · {option.label}</li>)}</ul>}
      <p>Answer · {page.question.answer}</p>
      <p>{page.question.workedSolution}</p>
      <pre>{JSON.stringify(page.question.hintLadder ?? {}, null, 2)}</pre>
      <details><summary>Teaching content</summary><pre>{JSON.stringify(page.objective, null, 2)}</pre></details>
      <p><strong>Independent approvals required:</strong> {DIMENSIONS.map((item) => {
        const count = new Set(page.decisions.filter((decision) => decision.dimension === item && decision.decision === 'approve').map((decision) => decision.uid)).size;
        return `${item}: ${Math.min(count, 2)}/2`;
      }).join(' · ')}</p>
      <ul>{page.decisions.map((decision) => <li key={decision.dimension + ':' + decision.uid}>{decision.dimension} · {decision.decision} · reviewer {decision.uid} · {decision.note}</li>)}</ul>
      <label>Note <textarea maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="button-primary" disabled={busy} onClick={() => void saveReview('approve')}>Approve area</button>
        <button disabled={busy || !note.trim()} onClick={() => void saveReview('changes_requested')}>Request changes</button>
        <button disabled={busy || ordinal === 0} onClick={() => void run(async () => { await loadReview(ordinal - 1); })}>Previous</button>
        <button disabled={busy || ordinal + 1 >= page.total} onClick={() => void run(async () => { await loadReview(ordinal + 1); })}>Next</button>
        <button disabled={busy} onClick={() => void run(async () => { await loadReview(ordinal); })}>Refresh</button>
      </div>
      {role === 'admin' && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <button className="button-primary" disabled={busy || page.released} onClick={() => void publishTopic()}>Release topic (review gate)</button>
        <button disabled={busy || !page.released} onClick={() => void withdrawTopic()}>Withdraw topic</button>
      </div>}
    </article>}
  </section>;
}
