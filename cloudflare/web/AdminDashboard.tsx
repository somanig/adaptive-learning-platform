import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';

type Role = 'student' | 'guardian' | 'reviewer' | 'admin';
type Pending = { uid: string; email: string; created_at: string };
type AdminUser = { uid: string; role: Role; enabled: number; email: string | null; enrollmentStatus: string | null };
type Gate = {
  id: string; title: string; pathway: string; questionCount: number; approvedCount: number;
  missingCount: number; released: boolean; canRelease: boolean; reasons: string[];
};
type AuditEntry = {
  id: string; source: 'release' | 'review'; at: string; actorUid: string; actorEmail: string | null;
  action: string; topicId: string | null; questionId: string | null; reason: string;
};
type Overview = {
  users: { total: number; enabled: number; byRole: Record<string, number> };
  pendingEnrollments: number;
  topics: { total: number; released: number };
  questions: { total: number };
  signoffs: { total: number; signedOff: number; missing: number };
  activity: {
    attempts: number; lastAnswerAt: string | null; reviewEvents: number;
    recentDaily: Array<{ day: string; requests: number; errors: number }>;
  };
  releaseGates: Gate[];
  audit: AuditEntry[];
};

const ROLES: Role[] = ['student', 'guardian', 'reviewer', 'admin'];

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

function displayName(account: { uid: string; email: string | null }) {
  return account.email || account.uid;
}

export function AdminDashboard({ user, currentUid, onOpenReview }: {
  user: User;
  currentUid: string;
  onOpenReview: (topicId: string) => void;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [pendingRoles, setPendingRoles] = useState<Record<string, 'student' | 'guardian' | 'reviewer'>>({});
  const [userRoles, setUserRoles] = useState<Record<string, Role>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('');
    try { await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); }
    finally { setBusy(false); }
  };

  async function loadAll() {
    const [summary, accountList, requestList] = await Promise.all([
      api<Overview>(user, 'admin/overview'),
      api<{ users: AdminUser[] }>(user, 'admin/users'),
      api<{ requests: Pending[] }>(user, 'enrollments'),
    ]);
    setOverview(summary);
    setUsers(accountList.users);
    setPending(requestList.requests);
    setUserRoles(Object.fromEntries(accountList.users.map((account) => [account.uid, account.role])));
  }

  useEffect(() => { void run(loadAll); }, [user]);

  async function decideRequest(request: Pending, decision: 'approve' | 'deny') {
    await run(async () => {
      await api(user, 'enrollments/' + encodeURIComponent(request.uid), {
        decision,
        role: pendingRoles[request.uid] ?? 'student',
      });
      await loadAll();
      setMessage((decision === 'approve' ? 'Approved ' : 'Denied ') + request.email + '.');
    });
  }

  async function updateUser(account: AdminUser, change: { role?: Role; enabled?: boolean }, note: string) {
    await run(async () => {
      await api(user, 'admin/users/' + encodeURIComponent(account.uid), change);
      await loadAll();
      setMessage(note + ' ' + displayName(account) + '.');
    });
  }

  const lastAnswer = overview?.activity.lastAnswerAt
    ? new Date(overview.activity.lastAnswerAt).toLocaleString()
    : 'No answers yet';

  return <section aria-labelledby="admin-dashboard-title">
    <h2 id="admin-dashboard-title">Admin dashboard</h2>
    <p className="muted">Pilot status at a glance. Only administrators can open this screen.</p>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!overview && !error && <p>Loading the dashboard…</p>}

    {overview && <>
      <article aria-labelledby="admin-overview-title">
        <h3 id="admin-overview-title">Overview</h3>
        <div className="stat-grid">
          <div className="stat-card"><p className="stat-value">{overview.users.total}</p><p className="muted">Total accounts ({overview.users.enabled} enabled)</p></div>
          <div className="stat-card"><p className="stat-value">{overview.users.byRole.admin ?? 0}</p><p className="muted">Admins</p></div>
          <div className="stat-card"><p className="stat-value">{overview.users.byRole.reviewer ?? 0}</p><p className="muted">Reviewers</p></div>
          <div className="stat-card"><p className="stat-value">{overview.users.byRole.guardian ?? 0}</p><p className="muted">Guardians</p></div>
          <div className="stat-card"><p className="stat-value">{overview.users.byRole.student ?? 0}</p><p className="muted">Students</p></div>
          <div className="stat-card"><p className="stat-value">{overview.pendingEnrollments}</p><p className="muted">Pending requests</p></div>
          <div className="stat-card"><p className="stat-value">{overview.topics.released} / {overview.topics.total}</p><p className="muted">Topics released</p></div>
          <div className="stat-card"><p className="stat-value">{overview.questions.total}</p><p className="muted">Questions in total</p></div>
          <div className="stat-card"><p className="stat-value">{overview.signoffs.signedOff}</p><p className="muted">Questions signed off</p></div>
          <div className="stat-card"><p className="stat-value">{overview.signoffs.missing}</p><p className="muted">Questions without a sign-off</p></div>
          <div className="stat-card"><p className="stat-value">{overview.activity.attempts}</p><p className="muted">Answers recorded</p></div>
          <div className="stat-card"><p className="stat-value">{overview.activity.reviewEvents}</p><p className="muted">Review events</p></div>
        </div>
        <p className="muted">Last answer: {lastAnswer}</p>
        {overview.activity.recentDaily.length > 0 && <details>
          <summary>Daily traffic (last {overview.activity.recentDaily.length} days)</summary>
          <ul>{overview.activity.recentDaily.map((day) => <li key={day.day}>{day.day}: {day.requests} requests, {day.errors} errors</li>)}</ul>
        </details>}
        <div className="row"><button disabled={busy} onClick={() => void run(async () => { await loadAll(); setMessage('Dashboard refreshed.'); })}>Refresh dashboard</button></div>
      </article>

      <article aria-labelledby="admin-accounts-title">
        <h3 id="admin-accounts-title">Account management</h3>
        <h4>Pending enrollment requests</h4>
        {!pending.length && <p>No pending requests.</p>}
        {pending.map((request) => <div className="admin-row" key={request.uid}>
          <p>{request.email} <span className="muted">Requested {new Date(request.created_at).toLocaleString()}</span></p>
          <label>Role for {request.email}
            <select value={pendingRoles[request.uid] ?? 'student'} disabled={busy}
              onChange={(e) => setPendingRoles({ ...pendingRoles, [request.uid]: e.target.value as 'student' | 'guardian' | 'reviewer' })}>
              <option value="student">Student</option>
              <option value="guardian">Guardian</option>
              <option value="reviewer">Reviewer</option>
            </select>
          </label>
          <div className="row">
            <button disabled={busy} onClick={() => void decideRequest(request, 'approve')}>Approve {request.email}</button>
            <button disabled={busy} onClick={() => void decideRequest(request, 'deny')}>Deny {request.email}</button>
          </div>
        </div>)}

        <h4>Pilot accounts</h4>
        {!users.length && <p>No accounts yet.</p>}
        {users.map((account) => {
          const isSelf = account.uid === currentUid;
          const selectedRole = userRoles[account.uid] ?? account.role;
          return <div className="admin-row" key={account.uid}>
            <p>{displayName(account)} {isSelf && <span className="muted">(you)</span>}
              <span className="muted"> · {account.role} · {account.enabled ? 'enabled' : 'disabled'}{account.enrollmentStatus ? ' · request ' + account.enrollmentStatus : ''}</span></p>
            {isSelf ? <p className="muted">You cannot change your own account.</p> : <div className="row">
              <label>Role for {displayName(account)}
                <select value={selectedRole} disabled={busy}
                  onChange={(e) => setUserRoles({ ...userRoles, [account.uid]: e.target.value as Role })}>
                  {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
              <button disabled={busy || selectedRole === account.role}
                onClick={() => void updateUser(account, { role: selectedRole }, 'Set role to ' + selectedRole + ' for')}>Save role</button>
              {account.enabled
                ? <button disabled={busy} onClick={() => void updateUser(account, { enabled: false }, 'Disabled')}>Disable {displayName(account)}</button>
                : <button disabled={busy} onClick={() => void updateUser(account, { enabled: true }, 'Enabled')}>Enable {displayName(account)}</button>}
            </div>}
          </div>;
        })}
      </article>

      <article aria-labelledby="admin-release-title">
        <h3 id="admin-release-title">Review and release</h3>
        <p className="muted">{overview.topics.released} of {overview.topics.total} topics released. {overview.signoffs.signedOff} of {overview.signoffs.total} questions signed off. {overview.signoffs.missing} need a sign-off.</p>
        {!overview.releaseGates.length && <p>No topics yet.</p>}
        {overview.releaseGates.map((topic) => <div className="admin-row" key={topic.id}>
          <h4>{topic.title}</h4>
          <p className="muted">Topic {topic.id}{topic.pathway ? ' · ' + topic.pathway : ''} · {topic.questionCount} questions · {topic.approvedCount} signed off · {topic.missingCount} missing sign-off</p>
          <p><strong>Release gate:</strong> {topic.released ? 'Released.' : topic.canRelease ? 'Ready to release.' : 'Cannot release yet.'}
            {!topic.canRelease && topic.reasons.length > 0 ? ' ' + topic.reasons.length + ' blocking reason(s).' : ''}</p>
          {!topic.canRelease && topic.reasons.length > 0 && <details>
            <summary>Show blocking reasons for {topic.title}</summary>
            <ul>{topic.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
          </details>}
          <div className="row"><button disabled={busy} onClick={() => onOpenReview(topic.id)}>Open review and release for {topic.title}</button></div>
        </div>)}
      </article>

      <article aria-labelledby="admin-audit-title">
        <h3 id="admin-audit-title">Audit</h3>
        <p className="muted">Read-only history of release and review actions.</p>
        {!overview.audit.length && <p>No audit entries yet.</p>}
        {overview.audit.length > 0 && <div className="table-wrap">
          <table>
            <caption>Release and review audit entries, newest first</caption>
            <thead><tr><th scope="col">Time</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Topic</th><th scope="col">Reason</th></tr></thead>
            <tbody>{overview.audit.map((entry) => <tr key={entry.id}>
              <td>{new Date(entry.at).toLocaleString()}</td>
              <td>{entry.actorEmail || entry.actorUid}</td>
              <td>{entry.source === 'release' ? 'Release' : 'Review'}: {entry.action}</td>
              <td>{entry.topicId ?? '—'}</td>
              <td>{entry.reason || '—'}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </article>
    </>}
  </section>;
}
