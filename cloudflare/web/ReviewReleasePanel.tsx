import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';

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
  signoff: Signoff | null;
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

async function api<T>(user: User, path: string, body?: object): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error((data as { error?: string }).error ?? 'Request failed.');
  return data as T;
}

export function ReviewReleasePanel({ user, topicId, role }: {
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
  const [bulkResult, setBulkResult] = useState<{ approved: number; skipped: number } | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); }
    finally { setBusy(false); }
  };

  async function loadQueue(id = topicId) {
    if (!id) { setQueue(null); return; }
    const data = await api<Queue>(user, 'signoff-queue/' + encodeURIComponent(id));
    setQueue(data);
    const firstPending = data.questions.findIndex((q) =>
      !q.signoff || q.signoff.decision !== 'approved' || q.signoff.content_hash !== q.contentHash);
    setIndex(firstPending >= 0 ? firstPending : 0);
  }
  async function loadTopics() {
    const data = await api<{ topics: TopicSummary[] }>(user, 'release-gates');
    setTopics(data.topics);
  }
  useEffect(() => {
    void run(async () => { await loadQueue(topicId); });
  }, [topicId, user]);
  useEffect(() => {
    if (role === 'admin') void run(loadTopics);
  }, [role, user]);

  async function saveSignoff(question: QueueQuestion, decision: 'approved' | 'rejected') {
    const comment = (comments[question.id] ?? '').trim();
    if (!comment) { setError('Add a short comment before saving a sign-off.'); return; }
    await run(async () => {
      await api(user, 'signoff/' + encodeURIComponent(topicId) + '/' + encodeURIComponent(question.id), {
        decision, comment, expectedContentHash: question.contentHash,
      });
      setComments({ ...comments, [question.id]: '' });
      await loadQueue(topicId);
      if (role === 'admin') await loadTopics();
      setMessage(decision === 'approved' ? 'Question signed off.' : 'Question rejected.');
    });
  }
  async function releaseSelected() {
    if (!selectedTopics.length) { setError('Select at least one topic.'); return; }
    await run(async () => {
      const result = await api<{ batchId: string; releasedTopics: string[] }>(user, 'release-batch', { topicIds: selectedTopics });
      await loadTopics(); await loadQueue(topicId);
      setSelectedTopics([]);
      setMessage('Released in batch ' + result.batchId + ': ' + result.releasedTopics.join(', '));
    });
  }
  async function saveBulkSignoffs() {
    if (!queue) return;
    const comment = bulkComment.trim();
    if (!comment) { setError('Add one short comment for the whole batch.'); return; }
    const confirmed = window.confirm(
      'Sign off all passing questions in "' + queue.topic.title + '" (' + queue.summary.total + ' questions) with one comment? Questions that fail a check will be skipped.'
    );
    if (!confirmed) return;
    await run(async () => {
      const result = await api<{ approved: number; skipped: number }>(user, 'signoff-batch/' + encodeURIComponent(topicId), { comment });
      setBulkComment('');
      setBulkResult({ approved: result.approved, skipped: result.skipped });
      await loadQueue(topicId);
      if (role === 'admin') await loadTopics();
      setMessage('Batch sign-off complete: ' + result.approved + ' approved, ' + result.skipped + ' skipped.');
    });
  }
  async function releaseCurrent() {
    await run(async () => {
      const result = await api<{ batchId: string; releasedTopics: string[] }>(user, 'release-batch', { topicIds: [topicId] });
      await loadTopics(); await loadQueue(topicId);
      setMessage('Released in batch ' + result.batchId + '.');
    });
  }
  async function withdrawCurrent() {
    const note = window.prompt('Reason for withdrawing this topic:');
    if (!note?.trim()) return;
    await run(async () => {
      await api(user, 'withdraw-batch', { topicIds: [topicId], note });
      await loadTopics(); await loadQueue(topicId);
      setMessage('Topic withdrawn.');
    });
  }

  const question = queue?.questions[index];
  return <section>
    <h2>Content sign-off and release</h2>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {queue && <article>
      <h3>{queue.topic.title}</h3>
      <p className="muted">Topic {queue.topic.id} · {queue.summary.total} questions · {queue.summary.approved} approved · {queue.summary.rejected} rejected · {queue.summary.missing} missing sign-off</p>
      <p><strong>Release gate:</strong> {queue.gate.canRelease ? 'Ready to release.' : 'Cannot release yet.'} {queue.topic.released ? 'This topic is released.' : 'This topic is not released.'}</p>
      {!queue.gate.canRelease && <details open><summary>{queue.gate.reasons.length} blocking reason(s)</summary>
        <ul>{queue.gate.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul></details>}
      {role === 'admin' && <div className="row">
        <button disabled={busy || !queue.gate.canRelease} onClick={() => void releaseCurrent()}>Release this topic</button>
        <button disabled={busy || !queue.topic.released} onClick={() => void withdrawCurrent()}>Withdraw this topic</button>
      </div>}
    </article>}
    {queue && <article>
      <h3>Bulk sign-off</h3>
      <p className="muted">Topic {queue.topic.title} · {queue.summary.total} questions. Every question that passes all checks is signed off as approved with one shared comment. Questions that fail a check are skipped.</p>
      {bulkResult && <p role="status">Last batch: {bulkResult.approved} approved, {bulkResult.skipped} skipped.</p>}
      <label>Batch comment <textarea maxLength={500} value={bulkComment} onChange={(e) => setBulkComment(e.target.value)} /></label>
      <div className="row">
        <button disabled={busy || !bulkComment.trim()} onClick={() => void saveBulkSignoffs()}>Sign off all passing questions</button>
      </div>
    </article>}
    {queue && question && <article>
      <h3>Reviewer queue · question {index + 1} of {queue.questions.length}</h3>
      <p><strong>Topic:</strong> {queue.topic.title} ({queue.topic.id})</p>
      <p><strong>Question:</strong> {question.text || '(No question text found.)'}</p>
      <p><strong>Answer:</strong> {question.answer || '(No answer found.)'}</p>
      <p><strong>Dimensions:</strong> {question.dimensions.join(', ')}</p>
      <p><strong>Review pass:</strong> {question.reviewPass} · <strong>Content hash:</strong> <code>{question.contentHash.slice(0, 16)}…</code></p>
      <h4>Checks that must pass</h4>
      <ul>{question.checks.map((check) => <li key={check.code}>{check.passed ? 'PASS' : 'FAIL'} · {check.label} — {check.message}</li>)}</ul>
      <p><strong>Current sign-off:</strong> {question.signoff
        ? `${question.signoff.decision} by ${question.signoff.reviewer_uid} at ${question.signoff.created_at} · "${question.signoff.comment}"`
        : 'None for this content pass.'}</p>
      <label>Comment <textarea maxLength={500} value={comments[question.id] ?? ''} onChange={(e) => setComments({ ...comments, [question.id]: e.target.value })}/></label>
      <div className="row">
        <button disabled={busy} onClick={() => void saveSignoff(question, 'approved')}>Sign off question</button>
        <button disabled={busy} onClick={() => void saveSignoff(question, 'rejected')}>Reject question</button>
        <button disabled={busy || index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
        <button disabled={busy || index + 1 >= queue.questions.length} onClick={() => setIndex(index + 1)}>Next</button>
      </div>
    </article>}
    {role === 'admin' && <article>
      <h3>Batch release</h3>
      <p className="muted">Select one or more topics. The server checks every question before it releases any topic.</p>
      {topics.map((topic) => <label key={topic.id}>
        <input type="checkbox" checked={selectedTopics.includes(topic.id)} onChange={(e) => {
          setSelectedTopics(e.target.checked
            ? [...selectedTopics, topic.id]
            : selectedTopics.filter((id) => id !== topic.id));
        }} /> {topic.title} · {topic.released ? 'Released' : topic.gate.canRelease ? 'Ready' : `${topic.gate.reasons.length} blocker(s)`} · {topic.questionCount} questions
      </label>)}
      <div className="row">
        <button disabled={busy || !selectedTopics.length} onClick={() => void releaseSelected()}>Release selected topics</button>
        <button disabled={busy} onClick={() => void run(loadTopics)}>Refresh topics</button>
      </div>
    </article>}
  </section>;
}
