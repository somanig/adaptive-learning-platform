import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { applyActionCode, ActionCodeOperation, checkActionCode, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type Auth, type User } from 'firebase/auth';
import './style.css';
import { verificationCodeFromLink } from './verificationLink';
import { ReviewReleasePanel } from './ReviewReleasePanel';

type Identity = {uid:string; role:'student'|'guardian'|'reviewer'|'admin'};
type GuardianChild = {id:string; displayName:string; learnerUid:string|null; createdAt:string;
  consentStatus:string; consentTextVersion:string|null; consentGrantedAt:string|null};
type Enrollment = {status:string; canBootstrap?:boolean};
type Pending = {uid:string; email:string; created_at:string};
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
  const [register,setRegister] = useState(false), [enrollment,setEnrollment] = useState<Enrollment|null>(null);
  const [verificationLink,setVerificationLink] = useState('');
  const [pending,setPending] = useState<Pending[]>([]), [roles,setRoles] = useState<Record<string,'student'|'guardian'|'reviewer'>>({});
  const [topics,setTopics] = useState<Topic[]>([]), [topicId,setTopicId] = useState('');
  const [question,setQuestion] = useState<Question|null>(null), [cursor,setCursor] = useState(-1), [topicComplete,setTopicComplete] = useState(false);
  const [answer,setAnswer] = useState(''), [hint,setHint] = useState(0), [feedback,setFeedback] = useState('');
  const [walkthrough,setWalkthrough] = useState<{answer:string;solution:string;steps:string[]}|null>(null);
  const [review,setReview] = useState<ReviewPage|null>(null), [ordinal,setOrdinal] = useState(0);
  const [dimension,setDimension] = useState('curriculum'), [note,setNote] = useState(''), [busy,setBusy] = useState(false);
  const [children,setChildren] = useState<GuardianChild[]>([]), [consentVersion,setConsentVersion] = useState('');
  const [newChildName,setNewChildName] = useState(''), [newLearnerUid,setNewLearnerUid] = useState(''), [guardianMessage,setGuardianMessage] = useState('');
  const attempt = useRef('');
  const run = async (work:()=>Promise<void>) => { setBusy(true); setError(''); try { await work(); }
    catch (e) {
      const code=(e as {code?:string})?.code;
      setError(code==='auth/popup-closed-by-user' ? 'Google sign-in was cancelled.' :
        code==='auth/popup-blocked' ? 'Please allow pop-ups for this site and try Google sign-in again.' :
        code==='auth/account-exists-with-different-credential' ? 'This email uses another sign-in method. Sign in with your existing method first.' :
        code==='auth/unauthorized-domain' || code==='auth/operation-not-allowed' ? 'Google sign-in is unavailable for this site. Please try again later.' :
        e instanceof Error ? e.message : 'Request failed.');
    } finally { setBusy(false); } };
  useEffect(() => {
    void call<{configured:boolean;firebase?:FirebaseOptions}>(null,'config').then((c) => {
      if (!c.configured || !c.firebase) { setError('The pilot sign-in configuration is not set.'); return; }
      const instance = getAuth(initializeApp(c.firebase)); setAuth(instance); setConfigured(true);
    }).catch(() => setError('Unable to load sign-in configuration.'));
  }, []);
  async function openAccount(u:User) {
    let state=await call<Enrollment>(u,'enrollment');
    if (state.canBootstrap) state=await call<Enrollment>(u,'enrollment',{});
    setEnrollment(state);
    if (state.status !== 'enrolled') return;
    const me=await call<Identity>(u,'me'); setIdentity(me);
    if (me.role==='guardian') { await loadChildren(u); return; }
    const list=await call<{topics:Topic[]}>(u,'topics'); setTopics(list.topics); setTopicId(list.topics[0]?.id ?? '');
    if (me.role==='admin') await loadPending(u);
  }
  async function loadChildren(u:User) {
    const result=await call<{children:GuardianChild[];consentTextVersion:string}>(u,'guardian/children');
    setChildren(result.children); setConsentVersion(result.consentTextVersion);
  }
  async function loadPending(u:User) {
    const list=await call<{requests:Pending[]}>(u,'enrollments'); setPending(list.requests);
  }
  async function verifyFromLink() {
    if (!auth || !user) return;
    const code=verificationCodeFromLink(verificationLink,auth.app.options.authDomain ?? '');
    if (!code) throw new Error('Paste the full verification link from your email.');
    const info=await checkActionCode(auth,code);
    if (info.operation!==ActionCodeOperation.VERIFY_EMAIL || info.data.email?.toLowerCase()!==user.email?.toLowerCase())
      throw new Error('This verification link does not match the signed-in account.');
    await applyActionCode(auth,code);
    setVerificationLink(''); await reload(user); await user.getIdToken(true); window.location.reload();
  }
  useEffect(() => auth ? onAuthStateChanged(auth,(u) => { setUser(u); setIdentity(null); setEnrollment(null); setPending([]); setTopics([]); setQuestion(null); setReview(null);
    setChildren([]); setGuardianMessage('');
    if (u?.emailVerified) void openAccount(u).catch((e:Error) => setError(e.message));
  }) : undefined, [auth]);
  const topic = topics.find((t) => t.id === topicId);
  async function next(after:number) {
    const result = await call<{question:Question|null;cursor?:number}>(user,'next?topic='+encodeURIComponent(topicId)+'&after='+after);
    setQuestion(result.question); setCursor(result.cursor ?? after); setTopicComplete(!result.question); setAnswer(''); setHint(0); setFeedback(''); setWalkthrough(null); attempt.current = crypto.randomUUID();
    if (!result.question) setFeedback('You have reached the end of this topic.');
  }
  async function loadReview(n:number) {
    const r = await call<ReviewPage>(user,'review/'+encodeURIComponent(topicId)+'?ordinal='+n); setReview(r); setOrdinal(n); setNote('');
  }
  async function selectTopic(id:string) {
    setTopicId(id); setQuestion(null); setTopicComplete(false); setReview(null); setCursor(-1); setOrdinal(0); setFeedback(''); setAnswer(''); setWalkthrough(null);
  }
  async function submit(skipped:boolean) {
    if (!question) return;
    const r = await call<{outcome:string;feedback:string;walkthrough?:{answer:string;solution:string;steps:string[]}|null}>(user,'answers',{questionId:question.questionId,attemptId:attempt.current,answer,skipped});
    setFeedback(r.outcome+': '+r.feedback);
    setWalkthrough(r.walkthrough ?? null);
  }
  async function nextInQueue() {
    const queue=await call<{nextOrdinal:number|null;remaining:number}>(user,'review-queue/'+encodeURIComponent(topicId)+'?dimension='+encodeURIComponent(dimension));
    if (queue.nextOrdinal===null) { setFeedback('You have completed this review area for every current question in this topic.'); return; }
    await loadReview(queue.nextOrdinal);
    setFeedback(`Review queue: ${queue.remaining} question(s) still need your ${dimension} review, including this one.`);
  }
  async function saveReview(decision:string) {
    if (!review) return;
    await call(user,'review/'+topicId+'/'+review.question.questionId,{dimension,decision,note,digest:review.digest});
    await loadReview(ordinal); setFeedback('Review saved.');
  }
  async function linkChild() {
    if (!user) return;
    setGuardianMessage('');
    await call(user,'guardian/children',{displayName:newChildName,...(newLearnerUid.trim() ? {learnerUid:newLearnerUid.trim()} : {})});
    setNewChildName(''); setNewLearnerUid(''); await loadChildren(user); setGuardianMessage('Child profile linked to your guardian account.');
  }
  async function giveConsent(child:GuardianChild) {
    if (!user) return;
    setGuardianMessage('');
    await call(user,'guardian/children/'+encodeURIComponent(child.id)+'/consent',{});
    await loadChildren(user); setGuardianMessage('Consent recorded for '+child.displayName+'.');
  }
  async function withdrawConsent(child:GuardianChild) {
    if (!user) return;
    setGuardianMessage('');
    await call(user,'guardian/children/'+encodeURIComponent(child.id)+'/consent/withdraw',{});
    await loadChildren(user); setGuardianMessage('Consent withdrawn. Further collection for '+child.displayName+' is blocked.');
  }
  async function exportChild(child:GuardianChild) {
    if (!user) return;
    setGuardianMessage('');
    const token=await user.getIdToken();
    const response=await fetch('/api/guardian/children/'+encodeURIComponent(child.id)+'/export',{headers:{Authorization:'Bearer '+token}});
    if (!response.ok) { const data=await response.json().catch(() => ({})) as {error?:string}; throw new Error(data.error ?? 'Export failed.'); }
    const url=URL.createObjectURL(await response.blob());
    const link=document.createElement('a'); link.href=url; link.download='child-'+child.id+'-export.json';
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    setGuardianMessage('Export downloaded for '+child.displayName+'.');
  }
  async function deleteChild(child:GuardianChild) {
    if (!user || !window.confirm('Delete all data for '+child.displayName+'? This cannot be undone.')) return;
    setGuardianMessage('');
    await call(user,'guardian/children/'+encodeURIComponent(child.id)+'/deletion-requests',{});
    await loadChildren(user); setGuardianMessage('Deletion completed for '+child.displayName+'.');
  }
  const availableHints = question ? Object.entries(question.hintsSafe) : [];
  return <main><header><div className="brand-lockup"><span className="brand-mark" aria-hidden="true">M</span><div><h1>MEDHORA</h1><p>Learn Smarter. Grow Further.</p></div></div><span className="pilot-label">P6 MATHEMATICS PILOT</span>{user && <button disabled={busy} onClick={() => void run(async () => { if(auth) await signOut(auth); setError(''); })}>Sign out</button>}</header>
    {error && <p className="error" role="alert">{error}</p>}
    {!user && <section><h2>{register ? 'Create an account' : 'Sign in'}</h2>
      <p>Use your Google account to continue. New users can request access after signing in.</p>
      <button disabled={!auth || busy} onClick={() => void run(async () => {
        if (!auth) return;
        const provider=new GoogleAuthProvider(); provider.setCustomParameters({prompt:'select_account'});
        await signInWithPopup(auth,provider);
      })}>Continue with Google</button>
      <details><summary>Use email and password</summary><p>{register ? 'Verify your email, then request access to the pilot.' : 'Sign in or create an account to request access.'}</p><form onSubmit={(e) => { e.preventDefault(); void run(async () => {
      if (!auth) return;
      if (register) { const credential=await createUserWithEmailAndPassword(auth,email,password); await sendEmailVerification(credential.user); }
      else await signInWithEmailAndPassword(auth,email,password); setPassword(''); }); }}>
      <label>Email <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}/></label>
      <label>Password <input type="password" required minLength={register ? 6 : undefined} autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)}/></label>
      <div className="row"><button disabled={!configured || busy}>{register ? 'Create account' : 'Sign in'}</button>
      <button type="button" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Back to sign in' : 'Create account'}</button>
      {!register && <button type="button" disabled={!auth || busy || !email.trim()} onClick={() => void run(async () => {
        if (auth) await sendPasswordResetEmail(auth,email); setError('If the account exists, a reset email has been sent.');
      })}>Reset password</button>}</div></form></details></section>}
    {user && !user.emailVerified && <section><h2>Verify your email</h2><p>Verify this account before opening the pilot.</p>
      <div className="row"><button disabled={busy} onClick={() => void run(async () => { await sendEmailVerification(user); setError('Verification email sent.'); })}>Send verification email</button>
      <button disabled={busy} onClick={() => void run(async () => { await reload(user); if (!user.emailVerified) { setError('Email is still unverified.'); return; }
        await user.getIdToken(true); window.location.reload(); })}>I verified my email</button></div>
      <details><summary>Verification link not working?</summary><p>Copy the full link from your verification email and paste it here. Keep it private.</p>
        <form onSubmit={(e) => { e.preventDefault(); void run(verifyFromLink); }}>
          <label>Verification link <input type="password" autoComplete="off" required value={verificationLink} onChange={(e) => setVerificationLink(e.target.value)}/></label>
          <button disabled={busy || !verificationLink.trim()}>Verify email here</button>
        </form></details></section>}
    {user && user.emailVerified && enrollment && enrollment.status !== 'enrolled' && <section><h2>Account access</h2>
      <p>{enrollment.canBootstrap ? 'Your verified email is eligible to activate the first administrator account.' :
        enrollment.status==='pending' ? 'Your request is waiting for administrator approval.' :
        enrollment.status==='denied' ? 'Your request was declined. Contact the administrator.' :
        enrollment.status==='disabled' ? 'Your access has been disabled. Contact the administrator.' : 'Request access for administrator approval.'}</p>
      {(enrollment.canBootstrap || enrollment.status==='not_requested') && <button disabled={busy} onClick={() => void run(async () => {
        const result=await call<Enrollment>(user,'enrollment',{}); setEnrollment(result); if (result.status==='enrolled') await openAccount(user);
      })}>{enrollment.canBootstrap ? 'Activate administrator account' : 'Request access'}</button>}</section>}
    {user && identity?.role==='admin' && <section><h2>Account approvals</h2>
      {!pending.length && <p>No pending requests.</p>}
      {pending.map((p) => <div key={p.uid}><p>{p.email}</p><label>Role <select value={roles[p.uid] ?? 'student'} onChange={(e) => setRoles({...roles,[p.uid]:e.target.value as 'student'|'guardian'|'reviewer'})}>
        <option value="student">Student</option><option value="guardian">Guardian</option><option value="reviewer">Reviewer</option></select></label>
        <div className="row">{['approve','deny'].map((decision) => <button key={decision} disabled={busy} onClick={() => void run(async () => {
          await call(user,'enrollments/'+p.uid,{decision,role:roles[p.uid] ?? 'student'}); await loadPending(user);
        })}>{decision==='approve' ? 'Approve' : 'Deny'}</button>)}</div></div>)}
      <button disabled={busy} onClick={() => void run(() => loadPending(user))}>Refresh requests</button></section>}
    {user && identity?.role === 'guardian' && <section><h2>Guardian and child data</h2>
      <p className="muted">Consent text version: {consentVersion || 'current version'}. Each child profile is visible only to its linked guardian account.</p>
      {guardianMessage && <p role="status">{guardianMessage}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void run(linkChild); }}>
        <label>Child display name <input required maxLength={80} value={newChildName} onChange={(e) => setNewChildName(e.target.value)}/></label>
        <label>Student account ID (optional) <input value={newLearnerUid} onChange={(e) => setNewLearnerUid(e.target.value)}/></label>
        <button disabled={busy || !newChildName.trim()}>Link a child</button>
      </form>
      {!children.length && <p>No linked children yet.</p>}
      {children.map((child) => <article key={child.id}><h3>{child.displayName}</h3>
        <p className="muted">Child profile {child.id}{child.learnerUid ? ' · Student account '+child.learnerUid : ' · No student account linked'}</p>
        <p>{child.consentStatus === 'active' ? 'Consent active · '+child.consentTextVersion+' · granted '+child.consentGrantedAt : 'Consent not active · further collection is blocked'}</p>
        <div className="row">
          {child.consentStatus === 'active'
            ? <button disabled={busy} onClick={() => void run(() => withdrawConsent(child))}>Withdraw consent</button>
            : <button disabled={busy} onClick={() => void run(() => giveConsent(child))}>Give consent</button>}
          <button disabled={busy} onClick={() => void run(() => exportChild(child))}>Export data (JSON)</button>
          <button disabled={busy} onClick={() => void run(() => deleteChild(child))}>Delete child data</button>
        </div></article>)}
    </section>}
    {user && identity && identity.role !== 'guardian' && <><p className="muted">Signed in as {identity.role === 'admin' ? 'admin (also student)' : identity.role}</p><section><label>Topic <select value={topicId} disabled={busy} onChange={(e) => void selectTopic(e.target.value)}>
      {topics.map((t) => <option key={t.id} value={t.id}>{t.title} · {t.pathway}{identity.role==='student' ? '' : ` · ${t.released ? 'Released' : 'Not released'} · ${t.total} questions`}</option>)}</select></label>
      {!topics.length && <p>No released topics are available.</p>}
      {topic && (identity.role === 'student' || identity.role === 'admin') && <><p>{topic.summary}</p>{topic.example && <details><summary>Worked example</summary><p>{topic.example.problem}</p>
        {topic.example.steps.map((s,i) => <p key={i}>{s.title} · {s.explanation}</p>)}<p>{topic.example.finalAnswer}</p></details>}
        {!question && !topicComplete && <button className="primary-action" disabled={busy} onClick={() => void run(() => next(-1))}>Start questions</button>}{topicComplete && <p className="completion-message" role="status">You have reached the end of the available questions in this topic. Great work completing this practice.</p>}</>}
      {topic && identity.role !== 'student' && <button disabled={busy} onClick={() => void run(() => loadReview(0))}>Open review</button>}
    </section>
    {(identity.role === 'student' || identity.role === 'admin') && question && <article className="student-question"><div className="question-kicker"><span>QUESTION {cursor+1}</span><span>{topic?.title}</span></div><h2>Question</h2><p className="muted">Take your time and think it through.</p><p className="question-stem">{question.stem}</p>
      {question.optionsPublic.length ? question.optionsPublic.map((o) => <label key={o.id}><input type="radio" name="answer" value={o.id} checked={answer===o.id} onChange={() => setAnswer(o.id)}/> {o.label}</label>)
        : <label>Your answer <input value={answer} maxLength={160} disabled={Boolean(feedback && !feedback.startsWith('invalid_format'))} onChange={(e) => setAnswer(e.target.value)}/></label>}
      <details className="hint-panel"><summary>Need a little help?</summary>{availableHints.slice(0,hint).map(([k,v]) => <p key={k} className="hint-step">{v}</p>)}
        {availableHints.length ? <button type="button" disabled={hint>=availableHints.length} onClick={() => setHint((n) => Math.min(n+1,availableHints.length))}>{hint>=availableHints.length ? 'All hints shown' : 'Show next hint'}</button> : <p className="muted">No hints are available for this question.</p>}</details>
      <div className="row"><button disabled={busy || !answer.trim() || Boolean(feedback && !feedback.startsWith('invalid_format'))} onClick={() => void run(() => submit(false))}>Check answer</button>
      <button disabled={busy || Boolean(feedback && !feedback.startsWith('invalid_format'))} onClick={() => void run(() => submit(true))}>Skip</button>
      <button disabled={busy || !feedback} onClick={() => void run(() => next(cursor))}>Next question</button></div>
      {feedback && <p role="status">{feedback}</p>}
      {walkthrough && <div><h3>Let us work through it</h3>
        {walkthrough.solution && <p>{walkthrough.solution}</p>}
        {walkthrough.answer && <p><strong>Correct answer:</strong> {walkthrough.answer}</p>}
        {walkthrough.steps.length > 0 && <details><summary>Steps to follow next time</summary><ol>{walkthrough.steps.map((s,i) => <li key={i}>{s}</li>)}</ol></details>}</div>}</article>}
    {identity.role !== 'student' && review && <article><h2>Review {ordinal+1} of {review.total}</h2><p>{review.question.prompt}</p>
      {review.question.options.length > 0 && <ul>{review.question.options.map((option) => <li key={option.id}>{option.id} · {option.label}</li>)}</ul>}
      <p>Answer · {review.question.answer}</p><p>{review.question.workedSolution}</p><pre>{JSON.stringify(review.question.hintLadder,null,2)}</pre>
      <details><summary>Teaching content</summary><pre>{JSON.stringify(review.objective,null,2)}</pre></details>
      <p><strong>Independent approvals required:</strong> {dimensions.map((d) => {
        const count=new Set(review.decisions.filter((r) => r.dimension===d && r.decision==='approve').map((r) => r.uid)).size;
        return `${d}: ${Math.min(count,2)}/2`;
      }).join(' · ')}</p>
      <ul>{review.decisions.map((d) => <li key={d.dimension+':'+d.uid}>{d.dimension} · {d.decision} · reviewer {d.uid} · {d.note}</li>)}</ul>
      <label>Review area <select value={dimension} onChange={(e) => setDimension(e.target.value)}>{dimensions.map((d) => <option key={d}>{d}</option>)}</select></label>
      <label>Note <textarea maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)}/></label>
      <div className="row"><button disabled={busy} onClick={() => void run(() => saveReview('approve'))}>Approve area</button>
      <button disabled={busy || !note.trim()} onClick={() => void run(() => saveReview('changes_requested'))}>Request changes</button>
      <button disabled={busy || ordinal===0} onClick={() => void run(() => loadReview(ordinal-1))}>Previous</button>
      <button disabled={busy || ordinal+1>=review.total} onClick={() => void run(() => loadReview(ordinal+1))}>Next</button>
      <button disabled={busy} onClick={() => void run(nextInQueue)}>Next needing my review</button></div>
      {identity.role === 'admin' && <div className="row"><button disabled={busy || review.released} onClick={() => void run(async () => {
        if (window.confirm('Release this fully reviewed topic?')) { await call(user,'release/'+topicId,{digest:review.digest}); await loadReview(ordinal); setFeedback('Topic released.'); }
      })}>Publish topic</button>{review.released && <button disabled={busy || !note.trim()} onClick={() => void run(async () => {
        await call(user,'withdraw/'+topicId,{note}); await loadReview(ordinal); setFeedback('Topic withdrawn.');
      })}>Withdraw topic</button>}</div>}
      {feedback && <p role="status">{feedback}</p>}</article>}
    {user && (identity.role === 'reviewer' || identity.role === 'admin') && topicId && <ReviewReleasePanel user={user} topicId={topicId} role={identity.role} />}
    </>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<Pilot/>);
