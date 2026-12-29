import React, { useEffect, useRef, useState } from 'react';
import type { LearningObjective } from '../types/domain';

type Dimension = 'curriculum' | 'mathematics' | 'hintSafety';
type Decision = { uid: string; decision: 'approve' | 'changes_requested'; note: string; at: string };
type Topic = { id: string; title: string; pathway: string; total: number; digest: string; complete: number; flagged: number; published: boolean };
type Question = { questionId: string; prompt: string; answer: string; workedSolution: string;
  purpose: string; difficultyLevel?: number; options: Array<{id: string; label: string}>;
  hintLadder: Record<string,string>; review: { decisions: Partial<Record<Dimension, Decision>> } | null };
type Page = { id: string; digest: string; total: number; example: LearningObjective['workedExample']; questions: Question[];
  teaching: Pick<LearningObjective, 'summary' | 'conceptSteps' | 'visual' | 'scopeNote' | 'officialSyllabusRef' | 'commonMisconceptions' | 'parentHomeActivity'> };
const dimensions: Array<[Dimension,string]> = [['curriculum','Curriculum'],['mathematics','Mathematics'],['hintSafety','Hint safety']];

export function P6ReviewWorkspace({ getAuthToken }: { getAuthToken: () => Promise<string | null> }) {
  const tokenProvider = useRef(getAuthToken);
  tokenProvider.current = getAuthToken;
  const [topics,setTopics] = useState<Topic[]>([]);
  const [selected,setSelected] = useState('');
  const [page,setPage] = useState<Page | null>(null);
  const [offset,setOffset] = useState(0);
  const [index,setIndex] = useState(0);
  const [dimension,setDimension] = useState<Dimension>('curriculum');
  const [note,setNote] = useState('');
  const [role,setRole] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [activity,setActivity] = useState<Array<Record<string,unknown>>>([]);
  const requestSequence = useRef(0);

  async function request<T>(path: string, body?: object): Promise<T> {
    const token = await tokenProvider.current();
    if (!token) throw new Error('Sign in with a verified reviewer or administrator account.');
    const res = await fetch('/api/p6-review' + path, { method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message ?? 'Review request failed.');
    return data as T;
  }
  async function refreshTopics() {
    const data = await request<{topics: Topic[]; role: string}>('/topics');
    setTopics(data.topics); setRole(data.role);
    setSelected((old) => old || data.topics[0]?.id || '');
  }
  useEffect(() => {
    let active = true;
    void refreshTopics().catch((e: Error) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!selected) return;
    const seq = ++requestSequence.current;
    setPage(null); setError('');
    void request<Page>('/topics/' + encodeURIComponent(selected) + '?offset=' + offset)
      .then((data) => { if (seq === requestSequence.current) setPage(data); })
      .catch((e: Error) => { if (seq === requestSequence.current) setError(e.message); });
  }, [selected,offset]);
  useEffect(() => {
    const timer = window.setInterval(() => { void refreshTopics().catch(() => {}); }, 20000);
    return () => window.clearInterval(timer);
  }, []);
  const topic = topics.find((t) => t.id === selected);
  const question = page?.questions[index];
  async function action(path: string, body: object, message: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      await request(path, body);
      await refreshTopics();
      if (selected) {
        const fresh = await request<Page>('/topics/' + encodeURIComponent(selected) + '?offset=' + offset);
        setPage(fresh);
      }
      if (path.endsWith('/review') && page) {
        if (index < page.questions.length-1) setIndex(index+1);
        else if (offset+page.questions.length < page.total) { setOffset(offset+20); setIndex(0); }
      }
      setNote(''); setNotice(message);
    } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); }
    finally { setBusy(false); }
  }
  function chooseTopic(id: string) { setSelected(id); setOffset(0); setIndex(0); setNote(''); setNotice(''); setActivity([]); }
  function move(direction: number) {
    if (!page) return;
    if (direction > 0 && index === page.questions.length-1 && offset + page.questions.length < page.total) {
      setOffset(offset+20); setIndex(0);
    } else if (direction < 0 && index === 0 && offset > 0) {
      setOffset(offset-20); setIndex(19);
    } else setIndex((i) => Math.max(0,Math.min(page.questions.length-1,i+direction)));
    setNote(''); setNotice('');
  }
  return <section className="space-y-4" aria-label="P6 collaborative review">
    <div className="rounded-xl border bg-white p-4 space-y-2">
      <h2 className="text-xl font-bold">P6 collaborative review</h2>
      <p>Review questions independently. Two or more reviewers must cover curriculum, mathematics and hint safety. Only an administrator can release a fully reviewed topic.</p>
      <button className="rounded border px-3 py-2" onClick={() => void refreshTopics().catch((e: Error) => setError(e.message))}>Refresh progress</button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {notice && <p role="status" className="text-green-700">{notice}</p>}
    </div>
    <div className="grid gap-4 lg:grid-cols-[minmax(220px,1fr)_2fr]">
      <nav aria-label="P6 topics" className="space-y-1 max-h-[70vh] overflow-auto">
        {topics.map((t) => <button key={t.id} disabled={busy} onClick={() => chooseTopic(t.id)}
          className={`block w-full rounded border p-2 text-left ${selected === t.id ? 'bg-sky-100' : 'bg-white'}`}>
          <span className="block font-semibold">{t.title}</span>
          <span className="text-xs">{t.pathway} · {t.complete}/{t.total} complete · {t.flagged} flagged · {t.published ? 'Released' : 'Unreleased'}</span>
        </button>)}
      </nav>
      {topic && page && question && <div className="rounded-xl border bg-white p-4 space-y-3">
        <h3 className="font-bold">{topic.title}</h3>
        <details><summary>Teaching content for curriculum review</summary>
          <p>{page.teaching.officialSyllabusRef} · {page.teaching.scopeNote}</p>
          <p>{page.teaching.summary}</p>
          <ul>{page.teaching.conceptSteps.map((step,i) => <li key={i}>{step}</li>)}</ul>
          <p>{page.teaching.visual.caption} · {page.teaching.visual.type}</p>
          <pre className="whitespace-pre-wrap text-xs">{JSON.stringify(page.teaching.commonMisconceptions, null, 2)}</pre>
          <p>{page.teaching.parentHomeActivity.title} · {page.teaching.parentHomeActivity.setting} · {page.teaching.parentHomeActivity.steps}</p>
        </details>
        <details><summary>Worked example for topic review</summary>
          <p>{page.example.problem}</p><p>{page.example.steps.map((s) => s.explanation).join(' ')}</p>
          <p>Answer: {page.example.finalAnswer}</p>
        </details>
        <p>Question {offset+index+1} of {page.total} · {question.purpose} · Level {question.difficultyLevel}</p>
        <p className="font-semibold">{question.prompt}</p>
        {question.options.length > 0 && <ul>{question.options.map((o) => <li key={o.id}>{o.id} · {o.label}</li>)}</ul>}
        <p><strong>Answer</strong> {question.answer}</p>
        <p><strong>Solution</strong> {question.workedSolution}</p>
        <details><summary>Hints</summary>{Object.entries(question.hintLadder).map(([k,v]) => <p key={k}>{k} · {v}</p>)}</details>
        <ul className="text-sm">{dimensions.map(([key,label]) => <li key={key}>{label} · {question.review?.decisions[key]?.decision ?? 'pending'} {question.review?.decisions[key]?.uid && ' · ' + question.review.decisions[key]?.uid} {question.review?.decisions[key]?.note}</li>)}</ul>
        <label className="block">Review area
          <select className="ml-2 border rounded p-2" value={dimension} onChange={(e) => setDimension(e.target.value as Dimension)}>
            {dimensions.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="block">Review note
          <textarea className="block w-full border rounded p-2" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          {(['approve','changes_requested'] as const).map((decision) => <button key={decision} disabled={busy || (decision === 'changes_requested' && !note.trim())}
            className="border rounded px-3 py-2 disabled:opacity-50"
            onClick={() => void action('/topics/' + selected + '/questions/' + question.questionId + '/review',
              { digest: page.digest, dimension, decision, note }, 'Review saved.')}>
            {decision === 'approve' ? 'Approve area' : 'Request changes'}
          </button>)}
        </div>
        <div className="flex gap-2">
          <button disabled={offset+index === 0} onClick={() => move(-1)} className="border rounded px-3 py-2">Previous</button>
          <button disabled={offset+index+1 >= page.total} onClick={() => move(1)} className="border rounded px-3 py-2">Next</button>
        </div>
        <details>
          <summary>Recent review activity</summary>
          <button disabled={busy} className="border rounded px-2 py-1" onClick={() => {
            void request<{events: Array<Record<string,unknown>>}>('/topics/' + selected + '/activity')
              .then((data) => setActivity(data.events)).catch((e: Error) => setError(e.message));
          }}>Load activity</button>
          {activity.map((event,i) => <p key={i} className="text-xs">{String(event.at)} · {String(event.action)} · {String(event.uid ?? event.publishedBy ?? '')} · {String(event.note ?? '')}</p>)}
        </details>
        {role === 'admin' && <div className="border-t pt-3 space-y-2">
          <p>Publishing releases this entire topic to learners. All questions and the worked example must be reviewed.</p>
          <button disabled={busy || topic.complete !== topic.total || topic.published} className="border rounded px-3 py-2 disabled:opacity-50"
            onClick={() => { if (window.confirm('Release this reviewed topic to learners?')) void action('/topics/' + selected + '/publish', { digest: page.digest }, 'Topic released.'); }}>Publish topic</button>
          {topic.published && <button disabled={busy || !note.trim()} className="border rounded px-3 py-2"
            onClick={() => void action('/topics/' + selected + '/withdraw', { note }, 'Topic withdrawn.')}>Withdraw with note</button>}
        </div>}
      </div>}
    </div>
  </section>;
}
