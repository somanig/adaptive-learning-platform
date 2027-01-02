import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest } from '../lib/api';
import { accountFirstName } from '../lib/useAdminRedirect';
import SkipLink from '../components/SkipLink';

type AuditEntry = {
  id: string;
  at: string;
  when?: string;
  kind: string;
  action: string;
  actorUid: string;
  actorName?: string | null;
  actorRole?: string | null;
  targetUid?: string | null;
  targetName?: string | null;
  topicId?: string | null;
  questionId?: string | null;
  summary: string;
  what?: string;
  message?: string;
};

export default function AuditPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('');
  const [actor, setActor] = useState('');
  const [target, setTarget] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => { setUser(next); setAuthReady(true); });
    }).catch((cause: unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'Sign-in is unavailable.'); setAuthReady(true); } });
    return () => { active = false; unsubscribe(); };
  }, []);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams();
      if (kind) params.set('kind', kind);
      if (actor.trim()) params.set('actor', actor.trim());
      if (target.trim()) params.set('target', target.trim());
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const query = params.toString();
      const result = await medhoraRequest<{ entries?: AuditEntry[]; rows?: AuditEntry[] }>(user, '/api/admin/audit' + (query ? '?' + query : ''));
      setEntries(result.entries ?? result.rows ?? []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load audit trail.'); }
    finally { setLoading(false); }
  }, [user, kind, actor, target, from, to]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); }
  }

  async function signOut() {
    if (!user) return;
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); setEntries([]); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.'); }
  }

  if (!authReady) return <main className="admin-shell"><p role="status">Checking secure access…</p></main>;
  if (!user) return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>Audit trail</h1><p>Sign in with an enabled administrator account to continue.</p><button className="button-primary" onClick={signIn}>Continue with Google</button>{error && <p role="alert">{error}</p>}</section></main>;
  if (error === 'Administrator access required.') return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>Administrator access only</h1><p>This account does not have the administrator role.</p><button className="admin-text-button" onClick={signOut}>Sign out</button></section></main>;

  return <div className="admin-shell">
    <SkipLink target="admin-main" />
    <header className="admin-header"><a href="/admin" className="admin-brand">MEDHORA <span>ADMIN</span></a><div><a className="admin-text-button" href="/admin">Dashboard</a><a className="admin-text-button" href="/admin/accounts">Accounts</a><a className="admin-text-button" href="/reviewer">Content review</a><span>{accountFirstName(user)}</span><button className="admin-text-button" onClick={signOut}>Sign out</button></div></header>
    <main id="admin-main" tabIndex={-1}>
    <div className="admin-heading"><div><p className="eyebrow">AUDIT</p><h1>Audit trail</h1><p>Read-only history of account, review and enrollment changes.</p></div></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <section className="admin-panel" style={{ maxWidth: 1240, margin: '0 auto 22px' }}>
      <div className="admin-panel-heading"><div><p className="eyebrow">FILTERS</p><h2>Filters</h2></div></div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <label>Kind<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="">All</option><option value="account">Account</option><option value="review">Review</option><option value="enrollment">Enrollment</option></select></label>
        <label>Actor<input value={actor} onChange={(event) => setActor(event.target.value)} placeholder="Actor account ID" /></label>
        <label>Target<input value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Target account ID" /></label>
        <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <button className="button-primary" disabled={loading} onClick={() => void load()}>Apply</button>
      </div>
    </section>
    {loading && <p className="admin-muted">Loading…</p>}
    <section className="admin-panel">
      <div className="admin-panel-heading"><div><p className="eyebrow">ENTRIES</p><h2>Audit entries</h2></div><span>{entries.length}</span></div>
      <div className="admin-table-wrap">
        <table>
          <thead><tr><th>When</th><th>Who</th><th>Role</th><th>What happened</th><th>About</th></tr></thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>{new Date((entry.at || entry.when || '').replace(' ', 'T') + (entry.at?.includes('T') ? '' : 'Z')).toLocaleString()}</td>
                <td>{entry.actorName || entry.actorUid}</td>
                <td>{entry.actorRole || '—'}</td>
                <td>{entry.summary || entry.what || entry.message}</td>
                <td>{entry.targetName || entry.targetUid || entry.topicId || entry.questionId || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!entries.length && !loading && <p className="admin-muted">No audit entries found.</p>}
    </section>
    </main>
  </div>;
}
