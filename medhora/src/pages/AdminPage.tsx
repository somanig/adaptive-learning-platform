import { useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest, type AdminOverview, type AdminStudent, type AuditEntry, type AuditKind, type AuditPage, type StudentSummary } from '../lib/api';
import { accountFirstName } from '../lib/useAdminRedirect';

type StudentDetail = StudentSummary & { student: Pick<AdminStudent, 'uid' | 'displayName' | 'level' | 'pathway'> };
type EnrollmentRequest = { uid: string; email: string; status: string; created_at: string };
type ApprovableRole = 'student' | 'guardian' | 'reviewer';
type AuditFilter = 'all' | AuditKind;
const AUDIT_FILTERS: AuditFilter[] = ['all', 'role', 'link', 'release', 'report'];

function formatAuditTime(at: string): string {
  const iso = at.includes('T') ? at : at.replace(' ', 'T') + 'Z';
  const when = new Date(iso);
  return Number.isNaN(when.getTime()) ? at : when.toLocaleString();
}

function auditWho(entry: AuditEntry): string {
  if (entry.actorName) return entry.actorName;
  return 'account ' + (entry.actorUid.length > 8 ? '…' + entry.actorUid.slice(-4) : entry.actorUid);
}

function auditWhat(entry: AuditEntry): string {
  const detail = Object.entries(entry.details).map(([key, value]) => key + ' ' + String(value)).join(' · ');
  return detail ? entry.action.replace(/[._]/g, ' ') + ' · ' + detail : entry.action.replace(/[._]/g, ' ');
}

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [selected, setSelected] = useState<StudentDetail | null>(null);
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('1');
  const [pathway, setPathway] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [enrollments, setEnrollments] = useState<EnrollmentRequest[]>([]);
  const [enrollmentRoles, setEnrollmentRoles] = useState<Record<string, ApprovableRole>>({});
  const [enrollmentMessage, setEnrollmentMessage] = useState('');
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [auditKind, setAuditKind] = useState<AuditFilter>('all');
  const [auditNext, setAuditNext] = useState<string | null>(null);
  const [auditMessage, setAuditMessage] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => { setUser(next); setAuthReady(true); });
    }).catch((cause: unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'Sign-in is unavailable.'); setAuthReady(true); } });
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    Promise.all([
      medhoraRequest<AdminOverview>(user, '/api/admin/summary'),
      medhoraRequest<{ students: AdminStudent[] }>(user, '/api/admin/students?search=' + encodeURIComponent(search)),
    ]).then(([stats, result]) => {
      if (active) { setOverview(stats); setStudents(result.students); setError(''); }
    }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load the administrator dashboard.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, search]);

  async function refreshEnrollments() {
    if (!user) return;
    const result = await medhoraRequest<{ requests: EnrollmentRequest[] }>(user, '/api/enrollments');
    setEnrollments(result.requests ?? []);
  }

  useEffect(() => {
    if (!user) { setEnrollments([]); return; }
    let active = true;
    medhoraRequest<{ requests: EnrollmentRequest[] }>(user, '/api/enrollments')
      .then((result) => { if (active) setEnrollments(result.requests ?? []); })
      .catch(() => { /* admin-only endpoint; ignore when access is denied */ });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user) { setAudit([]); return; }
    let active = true;
    const query = auditKind === 'all' ? '' : '?kind=' + auditKind;
    medhoraRequest<AuditPage>(user, '/api/admin/audit' + query)
      .then((page) => { if (active) { setAudit(page.entries ?? []); setAuditNext(page.nextBefore); setAuditMessage(''); } })
      .catch((cause: unknown) => { if (active) setAuditMessage(cause instanceof Error ? cause.message : 'Could not load the change history.'); });
    return () => { active = false; };
  }, [user, auditKind]);

  async function loadOlderChanges() {
    if (!user || !auditNext) return;
    const query = '?limit=50&before=' + encodeURIComponent(auditNext) + (auditKind === 'all' ? '' : '&kind=' + auditKind);
    try {
      const page = await medhoraRequest<AuditPage>(user, '/api/admin/audit' + query);
      setAudit([...audit, ...(page.entries ?? [])]);
      setAuditNext(page.nextBefore);
      setAuditMessage('');
    } catch (cause) { setAuditMessage(cause instanceof Error ? cause.message : 'Could not load older changes.'); }
  }

  async function decideEnrollment(request: EnrollmentRequest, decision: 'approve' | 'deny') {
    if (!user) return;
    const role = enrollmentRoles[request.uid] ?? 'student';
    setLoading(true); setError(''); setEnrollmentMessage('');
    try {
      await medhoraRequest(user, '/api/enrollments/' + encodeURIComponent(request.uid), {
        method: 'POST', body: JSON.stringify({ decision, role }),
      });
      await refreshEnrollments();
      setEnrollmentMessage(decision === 'approve' ? `Approved ${request.email} as ${role}.` : `Denied ${request.email}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save enrollment decision.'); }
    finally { setLoading(false); }
  }

  async function openStudent(uid: string) {
    if (!user) return;
    setLoading(true); setError('');
    try {
      const detail = await medhoraRequest<StudentDetail>(user, '/api/admin/students/' + encodeURIComponent(uid));
      setSelected(detail);
      setLevel(String(detail.student.level ?? 1));
      setPathway(detail.student.pathway ?? '');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load student.'); }
    finally { setLoading(false); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !selected) return;
    setLoading(true); setError('');
    const selectedLevel = Number(level);
    const selectedPathway = selectedLevel <= 4 ? null : pathway;
    try {
      await medhoraRequest(user, '/api/admin/students/' + encodeURIComponent(selected.student.uid) + '/profile', {
        method: 'PATCH', body: JSON.stringify({ level: selectedLevel, pathway: selectedPathway }),
      });
      await openStudent(selected.student.uid);
      const refreshed = await medhoraRequest<{ students: AdminStudent[] }>(user, '/api/admin/students?search=' + encodeURIComponent(search));
      setStudents(refreshed.students);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save student profile.'); }
    finally { setLoading(false); }
  }

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); }
  }

  async function signOut() {
    if (!user) return;
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); setSelected(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.'); }
  }

  if (!authReady) return <main className="admin-shell"><p role="status">Checking secure access…</p></main>;
  if (!user) return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>MEDHORA administration</h1><p>Sign in with an enabled administrator account to continue.</p><button className="button-primary" onClick={signIn}>Continue with Google</button>{error && <p role="alert">{error}</p>}</section></main>;
  if (error === 'Administrator access required.') return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>Administrator access only</h1><p>This account does not have the administrator role. The dashboard and student records are not available.</p><button className="admin-text-button" onClick={signOut}>Sign out</button></section></main>;

  return <main className="admin-shell">
    <header className="admin-header"><a href="/" className="admin-brand">MEDHORA <span>ADMIN</span></a><div><a className="admin-text-button" href="/reviewer">Content review</a><a className="admin-text-button" href="/?view=parent">Parent view</a><span>{accountFirstName(user)}</span><button className="admin-text-button" onClick={signOut}>Sign out</button></div></header>
    <div className="admin-heading"><div><p className="eyebrow">PLATFORM OVERVIEW</p><h1>Administrator dashboard</h1><p>Live counts from the shared learning database. This workspace is read-only except for student level and pathway.</p></div></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {overview && <section className="admin-stats">
      <article><span>Students</span><strong>{overview.students}</strong></article>
      <article><span>Practice attempts</span><strong>{overview.attempts}</strong></article>
      <article><span>Correct answers</span><strong>{overview.correct}</strong></article>
      <article><span>Incorrect answers</span><strong>{overview.incorrect}</strong></article>
      <article><span>Active days (7d)</span><strong>{overview.activeDaysLast7}</strong></article>
      <article><span>Objectives practised</span><strong>{overview.objectivesPractised} / {overview.curriculumObjectives}</strong></article>
    </section>}
    <section className="admin-panel" style={{ maxWidth: 1240, margin: '0 auto 22px' }}>
      <div className="admin-panel-heading"><div><p className="eyebrow">ACCOUNT APPROVALS</p><h2>Enrollment requests</h2></div><span>{enrollments.length}</span></div>
      {enrollmentMessage && <p role="status">{enrollmentMessage}</p>}
      {!enrollments.length && <p className="admin-muted">No pending enrollment requests.</p>}
      {enrollments.map((request) => <div key={request.uid} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: '10px 0', borderTop: '1px solid #ebe5f2' }}>
        <div style={{ flex: '1 1 220px' }}><strong>{request.email}</strong><br /><small className="admin-muted">{request.uid}</small></div>
        <label>Role <select value={enrollmentRoles[request.uid] ?? 'student'} onChange={(event) => setEnrollmentRoles({ ...enrollmentRoles, [request.uid]: event.target.value as ApprovableRole })}>
          <option value="student">Student</option><option value="guardian">Guardian</option><option value="reviewer">Reviewer</option>
        </select></label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="button-primary" disabled={loading} onClick={() => void decideEnrollment(request, 'approve')}>Approve</button>
          <button disabled={loading} onClick={() => void decideEnrollment(request, 'deny')}>Deny</button>
        </div>
      </div>)}
      <button className="admin-text-button" disabled={loading} onClick={() => void refreshEnrollments().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load enrollment requests.'))}>Refresh requests</button>
    </section>
    <section className="admin-panel" style={{ maxWidth: 1240, margin: '0 auto 22px' }}>
      <div className="admin-panel-heading">
        <div><p className="eyebrow">CHANGE HISTORY</p><h2>Who changed what</h2></div>
        <label>Show
          <select value={auditKind} onChange={(event) => setAuditKind(event.target.value as AuditFilter)}>
            {AUDIT_FILTERS.map((option) => <option key={option} value={option}>{option === 'all' ? 'All changes' : option}</option>)}
          </select>
        </label>
      </div>
      <p className="admin-muted">Role, link and release changes, with the adult who made them and the time. No learner details are kept here.</p>
      {auditMessage && <p role="alert">{auditMessage}</p>}
      {!audit.length && !auditMessage && <p className="admin-muted">No changes recorded yet.</p>}
      {audit.length > 0 && <div className="admin-table-wrap">
        <table>
          <thead><tr><th>When</th><th>Who</th><th>Change</th><th>Reference</th></tr></thead>
          <tbody>{audit.map((entry) => <tr key={entry.id}>
            <td>{formatAuditTime(entry.at)}</td>
            <td>{auditWho(entry)}</td>
            <td>{auditWhat(entry)}</td>
            <td>{entry.subjectLabel ?? entry.subjectId ?? '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      {auditNext && <button className="admin-text-button" onClick={() => void loadOlderChanges()}>Load older changes</button>}
    </section>
    <div className="admin-layout">
      <section className="admin-panel admin-student-list">
        <div className="admin-panel-heading"><div><p className="eyebrow">LEARNER ACCOUNTS</p><h2>Students</h2></div><span>{students.length}</span></div>
        <label className="admin-search">Search students<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or account ID"/></label>
        {loading && <p className="admin-muted">Loading…</p>}
        <div className="admin-student-rows">{students.map((student) => <button type="button" key={student.uid} className={selected?.student.uid === student.uid ? 'is-selected' : ''} onClick={() => openStudent(student.uid)}>
          <span className="admin-student-avatar">{student.displayName.slice(0, 1).toUpperCase()}</span><span className="admin-student-main"><strong>{student.displayName}</strong><small>Primary {student.level ?? 'not set'}{student.pathway ? ' · ' + student.pathway : ''}</small></span><span className="admin-student-count">{student.attempts} attempts</span>
        </button>)}
        {!students.length && !loading && <p className="admin-muted">No enabled student accounts match this search.</p>}</div>
      </section>
      <section className="admin-panel admin-student-detail">
        {!selected ? <div className="admin-empty"><span>✦</span><h2>Select a student</h2><p>Choose a learner to view their saved activity, topic accuracy and profile.</p></div> : <>
          <div className="admin-panel-heading"><div><p className="eyebrow">STUDENT RECORD</p><h2>{selected.student.displayName}</h2><small>{selected.student.uid}</small></div><button className="admin-text-button" onClick={() => setSelected(null)}>Close</button></div>
          <form className="admin-profile-form" onSubmit={saveProfile}><strong>Learning profile</strong><label>Primary level<select value={level} onChange={(event) => setLevel(event.target.value)}>{[1,2,3,4,5,6].map((item) => <option key={item} value={item}>Primary {item}</option>)}</select></label>{Number(level) >= 5 && <label>Mathematics pathway<select value={pathway} onChange={(event) => setPathway(event.target.value)} required><option value="">Choose pathway</option><option value="standard">Standard</option><option value="foundation">Foundation</option></select></label>}<button className="button-primary" type="submit" disabled={loading}>Save level / pathway</button></form>
          <div className="admin-detail-stats"><article><span>Attempts</span><strong>{selected.attempts}</strong></article><article><span>Correct</span><strong>{selected.correct}</strong></article><article><span>Incorrect</span><strong>{selected.incorrect}</strong></article><article><span>Last active</span><strong>{selected.lastActive ? new Date(selected.lastActive.replace(' ', 'T') + 'Z').toLocaleDateString() : '—'}</strong></article></div>
          <h3>Recent attempts</h3>{selected.recentAttempts.length ? <div className="admin-table-wrap"><table><thead><tr><th>Topic</th><th>Outcome</th><th>Time</th></tr></thead><tbody>{selected.recentAttempts.map((attempt) => <tr key={attempt.attemptId}><td>{attempt.topic}</td><td>{attempt.outcome}</td><td>{new Date(attempt.createdAt.replace(' ', 'T') + 'Z').toLocaleString()}</td></tr>)}</tbody></table></div> : <p className="admin-muted">No saved practice attempts.</p>}
          <h3>Accuracy by topic</h3>{selected.accuracyByTopic.length ? <div className="admin-topic-list">{selected.accuracyByTopic.map((topic) => <div key={topic.topic}><span>{topic.topic}</span><strong>{topic.accuracy === null ? '—' : topic.accuracy + '%'}</strong><small>{topic.correct} correct · {topic.incorrect} incorrect</small></div>)}</div> : <p className="admin-muted">No scored topic activity yet.</p>}
        </>}
      </section>
    </div>
    <p className="admin-footnote">All figures are read from the canonical Turso database through the authenticated Cloudflare Worker. No learner data is loaded directly from the browser database.</p>
  </main>;
}
