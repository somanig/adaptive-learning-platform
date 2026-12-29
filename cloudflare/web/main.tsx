import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, onAuthStateChanged, reload, sendEmailVerification, signInWithEmailAndPassword, signOut, type Auth, type User } from 'firebase/auth';
import './style.css';

type Identity = {uid:string; role:'student'|'reviewer'|'admin'};
type Topic = {id:string; title:string; pathway:string; digest:string; total:number; released:boolean; summary?:string;
  example?:{problem:string; steps:Array<{title:string; explanation:string}>; finalAnswer:string}};
type Question = {questionId:string; stem:string; optionsPublic:Array<{id:string;label:string}>; hintsSafe:Record<string,string>; format:string};
type Review = {questionId:string; prompt:string; answer:string; workedSolution:string; hintLadder:Record<string,string>; options:Array<{id:string;label:string}>};
type ReviewPage = {question:Review; objective:{summary:string; workedExample:unknown; conceptSteps:string[]; commonMisconceptions:unknown};
  digest:string; total:number; released:boolean; decisions:Array<{dimension:string; uid:string; decision:string; note:string}>};
const dimensions = ['curriculum','mathematics','hintSafety'];
async function call<T>(user:User|null, path:string, body?:object):Promise<T> {
  const token = user ? await user.getIdToken() : '';
  const response = await fetch('/api/'+path, {method:body ? 'POST' : 'GET',
    headers:{...(token ? {Authorization:'Bearer '+token} : {}), ...(body ? {'Content-Type':'application/json'} : {})},
    ...(body ? {body:JSON.stringify(body)} : {})});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Request failed.');
  return data as T;
}
function Pilot() {
  const [auth,setAuth] = useState<Auth|null>(null), [user,setUser] = useState<User|null>(null);
  const [configured,setConfigured] = useState(false), [identity,setIdentity] = useState<Identity|null>(null);
  const [email,setEmail] = useState(''), [password,setPassword] = useState(''), [error,setError] = useState('');
  const [topics,setTopics] = useState<Topic[]>([]), [topicId,setTopicId] = useState('');
  const [question,setQuestion] = useState<Question|null>(null), [cursor,setCursor] = useState(-1);
  const [answer,setAnswer] = useState(''), [hint,setHint] = useState(0), [feedback,setFeedback] = useState('');
  const [review,setReview] = useState<ReviewPage|null>(null), [ordinal,setOrdinal] = useState(0);
  const [dimension,setDimension] = useState('curriculum'), [note,setNote] = useState(''), [busy,setBusy] = useState(false);
  const attempt = useRef('');
  const run = async (work:()=>Promise<void>) => { setBusy(true); setError(''); try { await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); } finally { setBusy(false); } };
  useEffect(() => {
    void call<{configured:boolean;firebase?:FirebaseOptions}>(null,'config').then((c) => {
      if (!c.configured || !c.firebase) { setError('The pilot sign-in configuration is not set.'); return; }
      const instance = getAuth(initializeApp(c.firebase)); setAuth(instance); setConfigured(true);
    }).catch(() => setError('Unable to load sign-in configuration.'));
  }, []);
  useEffect(() => auth ? onAuthStateChanged(auth,(u) => { setUser(u); setIdentity(null); setTopics([]); setQuestion(null); setReview(null);
    if (u?.emailVerified) void call<Identity>(u,'me').then(async (me) => { setIdentity(me);
      const list = await call<{topics:Topic[]}>(u,'topics'); setTopics(list.topics); setTopicId(list.topics[0]?.id ?? '');
    }).catch((e:Error) => setError(e.message));
  }) : undefined, [auth]);
  const topic = topics.find((t) => t.id === topicId);
  async function next(after:number) {
    const result = await call<{question:Question|null;cursor?:number}>(user,'next?topic='+encodeURIComponent(topicId)+'&after='+after);
    setQuestion(result.question); setCursor(result.cursor ?? after); setAnswer(''); setHint(0); setFeedback(''); attempt.current = crypto.randomUUID();
    if (!result.question) setFeedback('You have reached the end of this topic.');
  }
  async function loadReview(n:number) {
    const r = await call<ReviewPage>(user,'review/'+encodeURIComponent(topicId)+'?ordinal='+n); setReview(r); setOrdinal(n); setNote('');
  }
  async function selectTopic(id:string) {
    setTopicId(id); setQuestion(null); setReview(null); setCursor(-1); setOrdinal(0); setFeedback(''); setAnswer('');
  }
  async function submit(skipped:boolean) {
    if (!question) return;
    const r = await call<{outcome:string;feedback:string}>(user,'answers',{questionId:question.questionId,attemptId:attempt.current,answer,skipped});
    setFeedback(r.outcome+': '+r.feedback);
  }
  async function saveReview(decision:string) {
    if (!review) return;
    await call(user,'review/'+topicId+'/'+review.question.questionId,{dimension,decision,note,digest:review.digest});
    await loadReview(ordinal); setFeedback('Review saved.');
  }
  return <main><header><h1>P6 Mathematics pilot</h1>{user && <button disabled={busy} onClick={() => void run(async () => { if(auth) await signOut(auth); setError(''); })}>Sign out</button>}</header>
    {error && <p className="error" role="alert">{error}</p>}
    {!user && <section><h2>Sign in</h2><p>Use an enrolled, verified account.</p><form onSubmit={(e) => { e.preventDefault(); void run(async () => {
      if (auth) await signInWithEmailAndPassword(auth,email,password); setPassword(''); }); }}>
      <label>Email <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}/></label>
      <label>Password <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}/></label>
      <button disabled={!configured || busy}>Sign in</button></form></section>}
    {user && !user.emailVerified && <section><h2>Verify your email</h2><p>Verify this account before opening the pilot.</p>
      <div className="row"><button disabled={busy} onClick={() => void run(async () => { await sendEmailVerification(user); setError('Verification email sent.'); })}>Send verification email</button>
      <button disabled={busy} onClick={() => void run(async () => { await reload(user); if (!user.emailVerified) { setError('Email is still unverified.'); return; }
        await user.getIdToken(true); window.location.reload(); })}>I verified my email</button></div></section>}
    {user && identity && <><p className="muted">Signed in as {identity.role}</p><section><label>Topic <select value={topicId} disabled={busy} onChange={(e) => void selectTopic(e.target.value)}>
      {topics.map((t) => <option key={t.id} value={t.id}>{t.title} · {t.pathway}</option>)}</select></label>
      {!topics.length && <p>No released topics are available.</p>}
      {topic && identity.role === 'student' && <><p>{topic.summary}</p>{topic.example && <details><summary>Worked example</summary><p>{topic.example.problem}</p>
        {topic.example.steps.map((s,i) => <p key={i}>{s.title} · {s.explanation}</p>)}<p>{topic.example.finalAnswer}</p></details>}
        {!question && <button disabled={busy} onClick={() => void run(() => next(-1))}>Start questions</button>}</>}
      {topic && identity.role !== 'student' && <button disabled={busy} onClick={() => void run(() => loadReview(0))}>Open review</button>}
    </section>
    {identity.role === 'student' && question && <article><h2>Question</h2><p>{question.stem}</p>
      {question.optionsPublic.length ? question.optionsPublic.map((o) => <label key={o.id}><input type="radio" name="answer" value={o.id} checked={answer===o.id} onChange={() => setAnswer(o.id)}/> {o.label}</label>)
        : <label>Your answer <input value={answer} maxLength={160} disabled={Boolean(feedback && !feedback.startsWith('invalid_format'))} onChange={(e) => setAnswer(e.target.value)}/></label>}
      <details><summary>Hints</summary>{Object.entries(question.hintsSafe).slice(0,hint).map(([k,v]) => <p key={k}>{v}</p>)}
        <button disabled={hint>=4} onClick={() => setHint((n) => n+1)}>Show next hint</button></details>
      <div className="row"><button disabled={busy || !answer.trim() || Boolean(feedback && !feedback.startsWith('invalid_format'))} onClick={() => void run(() => submit(false))}>Check answer</button>
      <button disabled={busy || Boolean(feedback && !feedback.startsWith('invalid_format'))} onClick={() => void run(() => submit(true))}>Skip</button>
      <button disabled={busy} onClick={() => void run(() => next(cursor))}>Next question</button></div>
      {feedback && <p role="status">{feedback}</p>}</article>}
    {identity.role !== 'student' && review && <article><h2>Review {ordinal+1} of {review.total}</h2><p>{review.question.prompt}</p>
      {review.question.options.length > 0 && <ul>{review.question.options.map((option) => <li key={option.id}>{option.id} · {option.label}</li>)}</ul>}
      <p>Answer · {review.question.answer}</p><p>{review.question.workedSolution}</p><pre>{JSON.stringify(review.question.hintLadder,null,2)}</pre>
      <details><summary>Teaching content</summary><pre>{JSON.stringify(review.objective,null,2)}</pre></details>
      <ul>{review.decisions.map((d) => <li key={d.dimension}>{d.dimension} · {d.decision} · {d.uid} · {d.note}</li>)}</ul>
      <label>Review area <select value={dimension} onChange={(e) => setDimension(e.target.value)}>{dimensions.map((d) => <option key={d}>{d}</option>)}</select></label>
      <label>Note <textarea maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)}/></label>
      <div className="row"><button disabled={busy} onClick={() => void run(() => saveReview('approve'))}>Approve area</button>
      <button disabled={busy || !note.trim()} onClick={() => void run(() => saveReview('changes_requested'))}>Request changes</button>
      <button disabled={busy || ordinal===0} onClick={() => void run(() => loadReview(ordinal-1))}>Previous</button>
      <button disabled={busy || ordinal+1>=review.total} onClick={() => void run(() => loadReview(ordinal+1))}>Next</button></div>
      {identity.role === 'admin' && <div className="row"><button disabled={busy || review.released} onClick={() => void run(async () => {
        if (window.confirm('Release this fully reviewed topic?')) { await call(user,'release/'+topicId,{digest:review.digest}); await loadReview(ordinal); setFeedback('Topic released.'); }
      })}>Publish topic</button>{review.released && <button disabled={busy || !note.trim()} onClick={() => void run(async () => {
        await call(user,'withdraw/'+topicId,{note}); await loadReview(ordinal); setFeedback('Topic withdrawn.');
      })}>Withdraw topic</button>}</div>}
      {feedback && <p role="status">{feedback}</p>}</article>}
    </>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<Pilot/>);
