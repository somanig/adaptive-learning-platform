import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';

type Signoff = {
  decision: 'approved' | 'rejected';
  comment: string;
  reviewer_uid: string;
  created_at: string;
  review_pass: number;
  content_hash: string;
};
type Check = { code: string; label: string; passed: boolean; message: string };
type QueueQuestion = {
  id: string; ordinal: number; purpose: string; text: string; answer: string;
  dimensions: string[]; checks: Check[]; contentHash: string; reviewPass: number;
  signoff: Signoff | null; flags: string[]; flagReasons: string[];
};
type Gate = {
  topicId: string; canRelease: boolean; reasons: string[]; questionCount: number;
  approvedCount: number; released: boolean;
};
type Queue = {
  topic: { id: string; title: string; digest: string; released: boolean };
  gate: Gate;
  summary: { total: number; approved: number; rejected: number; missing: number };
  questions: QueueQuestion[];
};
type TopicSummary = {
  id: string; title: string; pathway: string; questionCount: number; released: boolean; gate: Gate;
};

export default function ReviewReleasePanel({ user, topicId, role }: {
  user: User;
  topicId: string;
  role: 'reviewer' | 'admin';
}) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [bulkComment, setBulkComment] = useState('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [bulkResult, setBulkResult] = useState<{ approved: number; skipped: number } | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Request failed.'); }
    finally { setBusy(false); }
  };

  async function loadQueue(id = topicId) {
    if (!id) { setQueue(null); return; }
    const data = await medhoraRequest<Queue>(user, '/api/signoff-queue/' + encodeURIComponent(id));
    setQueue(data);
    const firstPending = data.questions.findIndex((question) =>
      !question.signoff || question.signoff.decision !== 'approved' || question.signoff.content_hash !== question.contentHash);
    setIndex(firstPending >= 0 ? firstPending : 0);
  }
  async function loadTopics() {
    const data = await medhoraRequest<{ topics: TopicSummary[] }>(user, '/api/release-gates');
    setTopics(data.topics);
  }

  useEffect(() => {
    void run(async () => { await loadQueue(topicId); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId, user]);
  useEffect(() => {
    void run(async () => { await loadTopics(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function saveSignoff(question: QueueQuestion, decision: 'approved' | 'rejected') {
    const comment = (comments[question.id] ?? '').trim();
    if (!comment) { setError('Add a short comment before saving a sign-off.'); return; }
    await run(async () => {
      await medhoraRequest(user, '/api/signoff/' + encodeURIComponent(topicId) + '/' + encodeURIComponent(question.id), {
        method: 'POST',
        body: JSON.stringify({ decision, comment, expectedContentHash: question.contentHash }),
      });
      setComments({ ...comments, [question.id]: '' });
      await loadQueue(topicId);
      await loadTopics();
      setMessage(decision === 'approved' ? 'Question signed off.' : 'Question rejected.');
    });
  }
  async function releaseSelected() {
    if (!selectedTopics.length) { setError('Select at least one topic.'); return; }
    await run(async () => {
      const result = await medhoraRequest<{ batchId: string; releasedTopics: string[] }>(user, '/api/release-batch', {
        method: 'POST', body: JSON.stringify({ topicIds: selectedTopics }),
      });
      await loadTopics(); await loadQueue(topicId);
      setSelectedTopics([]);
      setMessage('Released in batch ' + result.batchId + ': ' + result.releasedTopics.join(', '));
    });
  }
  async function withdrawSelected() {
    if (!selectedTopics.length) { setError('Select at least one topic.'); return; }
    const note = withdrawNote.trim();
    if (!note) { setError('Add a reason before withdrawing topics.'); return; }
    await run(async () => {
      const result = await medhoraRequest<{ batchId: string; withdrawnTopics: string[] }>(user, '/api/withdraw-batch', {
        method: 'POST', body: JSON.stringify({ topicIds: selectedTopics, note }),
      });
      await loadTopics(); await loadQueue(topicId);
      setSelectedTopics([]); setWithdrawNote('');
      setMessage('Withdrawn in batch ' + result.batchId + ': ' + result.withdrawnTopics.join(', '));
    });
  }
  async function saveBulkSignoffs() {
    if (!queue) return;
    const comment = bulkComment.trim();
    if (!comment) { setError('Add one short comment for the whole batch.'); return; }
    await run(async () => {
      const result = await medhoraRequest<{ approved: number; skipped: number }>(user, '/api/signoff-batch/' + encodeURIComponent(topicId), {
        method: 'POST', body: JSON.stringify({ comment }),
      });
      setBulkComment('');
      setBulkResult({ approved: result.approved, skipped: result.skipped });
      await loadQueue(topicId);
      await loadTopics();
      setMessage('Batch sign-off complete: ' + result.approved + ' approved, ' + result.skipped + ' skipped.');
    });
  }
  async function releaseCurrent() {
    await run(async () => {
      const result = await medhoraRequest<{ batchId: string; releasedTopics: string[] }>(user, '/api/release-batch', {
        method: 'POST', body: JSON.stringify({ topicIds: [topicId] }),
      });
      await loadTopics(); await loadQueue(topicId);
      setMessage('Released in batch ' + result.batchId + '.');
    });
  }
  async function withdrawCurrent() {
    const note = window.prompt('Reason for withdrawing this topic:');
    if (!note?.trim()) return;
    await run(async () => {
      await medhoraRequest(user, '/api/withdraw-batch', {
        method: 'POST', body: JSON.stringify({ topicIds: [topicId], note }),
      });
      await loadTopics(); await loadQueue(topicId);
      setMessage('Topic withdrawn.');
    });
  }

  const question = queue?.questions[index];
  return <section className="admin-panel">
    <h2>Content sign-off and release gate</h2>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {queue && <article>
      <h3>{queue.topic.title}</h3>
      <p className="admin-muted">Topic {queue.topic.id} · {queue.summary.total} questions · {queue.summary.approved} approved · {queue.summary.rejected} rejected · {queue.summary.missing} missing sign-off</p>
      <p><strong>Release gate:</strong> {queue.gate.canRelease ? 'Ready to release.' : 'Cannot release yet.'} {queue.topic.released ? 'This topic is released.' : 'This topic is not released.'}</p>
      {!queue.gate.canRelease && <details open><summary>{queue.gate.reasons.length} blocking reason(s)</summary>
        <ul>{queue.gate.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul></details>}
      {role === 'admin' && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="button-primary" disabled={busy || !queue.gate.canRelease} onClick={() => void releaseCurrent()}>Release this topic</button>
        <button disabled={busy || !queue.topic.released} onClick={() => void withdrawCurrent()}>Withdraw this topic</button>
      </div>}
      <h4>Questions in this topic</h4>
      <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid #ebe5f2', borderRadius: 12, padding: 8 }}>
        {queue.questions.map((item, itemIndex) => {
          const passed = item.checks.every((check) => check.passed);
          return <button key={item.id} type="button" onClick={() => setIndex(itemIndex)}
            style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 4, background: itemIndex === index ? '#f1eafb' : '#fff', color: '#392d4c', borderColor: '#ebe5f2' }}>
            {item.ordinal + 1}. {item.id} · {passed ? 'PASS' : 'FAIL'} · {!item.signoff ? 'no sign-off' : item.signoff.decision === 'approved' && item.signoff.content_hash === item.contentHash ? 'approved' : 'not current'}
          </button>;
        })}
      </div>
    </article>}
    {queue && <article>
      <h3>Bulk sign-off</h3>
      <p className="admin-muted">Every question that passes all checks is signed off as approved with one shared comment. Questions that fail a check are skipped.</p>
      {bulkResult && <p role="status">Last batch: {bulkResult.approved} approved, {bulkResult.skipped} skipped.</p>}
      <label>Batch comment <textarea maxLength={500} value={bulkComment} onChange={(event) => setBulkComment(event.target.value)} /></label>
      <div>
        <button className="button-primary" disabled={busy || !bulkComment.trim()} onClick={() => void saveBulkSignoffs()}>Sign off all passing questions</button>
      </div>
    </article>}
    {queue && question && <article>
      <h3>Reviewer queue · question {index + 1} of {queue.questions.length}</h3>
      <p><strong>Question:</strong> {question.text || '(No question text found.)'}</p>
      <p><strong>Answer:</strong> {question.answer || '(No answer found.)'}</p>
      <p><strong>Dimensions:</strong> {question.dimensions.join(', ')}</p>
      <p><strong>Review pass:</strong> {question.reviewPass} · <strong>Content hash:</strong> <code>{question.contentHash.slice(0, 16)}…</code></p>
      <h4>Checks that must pass</h4>
      <ul>{question.checks.map((check) => <li key={check.code}>{check.passed ? 'PASS' : 'FAIL'} · {check.label} — {check.message}</li>)}</ul>
      <p><strong>Current sign-off:</strong> {question.signoff
        ? `${question.signoff.decision} by ${question.signoff.reviewer_uid} at ${question.signoff.created_at} · \"${question.signoff.comment}\"`
        : 'None for this content pass.'}</p>
      <label>Comment <textarea maxLength={500} value={comments[question.id] ?? ''} onChange={(event) => setComments({ ...comments, [question.id]: event.target.value })} /></label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="button-primary" disabled={busy} onClick={() => void saveSignoff(question, 'approved')}>Sign off question</button>
        <button disabled={busy} onClick={() => void saveSignoff(question, 'rejected')}>Reject question</button>
        <button disabled={busy || index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
        <button disabled={busy || index + 1 >= queue.questions.length} onClick={() => setIndex(index + 1)}>Next</button>
      </div>
    </article>}
    <article>
      <h3>Topic release gate list</h3>
      <p className="admin-muted">Every topic shows its gate status. Admin accounts can release or withdraw selected topics.</p>
      {topics.map((topic) => <label key={topic.id} style={{ display: 'block' }}>
        {role === 'admin' && <input type="checkbox" checked={selectedTopics.includes(topic.id)} onChange={(event) => {
          setSelectedTopics(event.target.checked
            ? [...selectedTopics, topic.id]
            : selectedTopics.filter((id) => id !== topic.id));
        }} />}{' '}
        {topic.title} · {topic.released ? 'Released' : topic.gate.canRelease ? 'Ready' : `${topic.gate.reasons.length} blocker(s)`} · {topic.questionCount} questions
      </label>)}
      {role === 'admin' && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <button className="button-primary" disabled={busy || !selectedTopics.length} onClick={() => void releaseSelected()}>Release selected topics</button>
        <input placeholder="Withdrawal reason" value={withdrawNote} onChange={(event) => setWithdrawNote(event.target.value)} />
        <button disabled={busy || !selectedTopics.length || !withdrawNote.trim()} onClick={() => void withdrawSelected()}>Withdraw selected topics</button>
        <button disabled={busy} onClick={() => void run(loadTopics)}>Refresh topics</button>
      </div>}
      {role !== 'admin' && <button disabled={busy} onClick={() => void run(loadTopics)}>Refresh topics</button>}
    </article>
  </section>;
}