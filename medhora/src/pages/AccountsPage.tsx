import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, signInWithGoogle, signOutMedhora } from '../lib/firebase';
import { medhoraRequest, type AdminAccount } from '../lib/api';
import { accountFirstName } from '../lib/useAdminRedirect';
import SkipLink from '../components/SkipLink';

export default function AccountsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    getFirebaseAuth().then((auth) => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (next) => { setUser(next); setAuthReady(true); });
    }).catch((cause: unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'Sign-in is unavailable.'); setAuthReady(true); } });
    return () => { active = false; unsubscribe(); };
  }, []);

  const loadAccounts = useCallback(async () => {
    if (!user) return;
    setLoading(true); setError(''); setMessage('');
    try {
      const result = await medhoraRequest<{ accounts: AdminAccount[] }>(user, '/api/admin/accounts');
      setAccounts(result.accounts ?? []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load accounts.'); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => {
    if (user) void loadAccounts();
  }, [user, loadAccounts]);

  async function changeRole(account: AdminAccount, role: string) {
    if (!user) return;
    const isSelf = account.uid === user.uid;
    if (isSelf && !window.confirm('Change your own role? Your administrator access will be removed immediately. You will need another active administrator to restore it.')) return;
    if (role === 'admin' && account.role !== 'admin' && !window.confirm('Grant administrator access to this account?')) return;
    if (account.role === 'admin' && role !== 'admin' && !window.confirm('Remove administrator access from this account?')) return;
    setLoading(true); setError(''); setMessage('');
    try {
      await medhoraRequest(user, '/api/admin/accounts/' + encodeURIComponent(account.uid), {
        method: 'PATCH', body: JSON.stringify({ role }),
      });
      await loadAccounts();
      setMessage('Role updated.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update account.'); }
    finally { setLoading(false); }
  }

  async function toggleEnabled(account: AdminAccount) {
    if (!user) return;
    setLoading(true); setError(''); setMessage('');
    try {
      await medhoraRequest(user, '/api/admin/accounts/' + encodeURIComponent(account.uid), {
        method: 'PATCH', body: JSON.stringify({ enabled: account.enabled !== 1 }),
      });
      await loadAccounts();
      setMessage(account.enabled === 1 ? 'Account disabled.' : 'Account enabled.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update account.'); }
    finally { setLoading(false); }
  }

  async function signIn() {
    try { const auth = await getFirebaseAuth(); await signInWithGoogle(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Google sign-in failed.'); }
  }

  async function signOut() {
    if (!user) return;
    try { const auth = await getFirebaseAuth(); await signOutMedhora(auth); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign-out failed.'); }
  }

  if (!authReady) return <main className="admin-shell"><p role="status">Checking secure access…</p></main>;
  if (!user) return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>Account administration</h1><p>Sign in with an enabled administrator account to continue.</p><button className="button-primary" onClick={signIn}>Continue with Google</button>{error && <p role="alert">{error}</p>}</section></main>;
  if (error === 'Administrator access required.') return <main className="admin-shell"><section className="admin-panel admin-auth"><h1>Administrator access only</h1><p>This account does not have the administrator role.</p><button className="admin-text-button" onClick={signOut}>Sign out</button></section></main>;

  return <div className="admin-shell">
    <SkipLink target="admin-main" />
    <header className="admin-header"><a href="/admin" className="admin-brand">MEDHORA <span>ADMIN</span></a><div><a className="admin-text-button" href="/admin">Dashboard</a><a className="admin-text-button" href="/reviewer">Content review</a><span>{accountFirstName(user)}</span><button className="admin-text-button" onClick={signOut}>Sign out</button></div></header>
    <main id="admin-main" tabIndex={-1}>
    <div className="admin-heading"><div><p className="eyebrow">ACCOUNTS</p><h1>Accounts and roles</h1><p>Change an account role or disable and enable an account. Changes are audited.</p></div></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {loading && <p className="admin-muted">Loading…</p>}
    <section className="admin-panel">
      <div className="admin-panel-heading"><div><p className="eyebrow">ACCOUNT LIST</p><h2>Accounts</h2></div><span>{accounts.length}</span></div>
      <div className="admin-table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Account ID</th><th>Role</th><th>Status</th><th>Profile</th><th>Actions</th></tr></thead>
          <tbody>
            {accounts.map((account) => (
              <tr key={account.uid}>
                <td>{account.displayName || account.uid}</td>
                <td>{account.uid}</td>
                <td>
                  <select value={account.role} disabled={loading} aria-label={`Role for ${account.displayName || account.uid}`} onChange={(event) => void changeRole(account, event.target.value)}>
                    <option value="student">Student</option>
                    <option value="guardian">Guardian</option>
                    <option value="teacher">Teacher</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td>{account.enabled === 1 ? 'Active' : 'Disabled'}</td>
                <td>{account.primaryLevel ? 'Primary ' + account.primaryLevel + (account.pathway ? ' · ' + account.pathway : '') : '—'}</td>
                <td><button disabled={loading} onClick={() => void toggleEnabled(account)}>{account.enabled === 1 ? 'Disable' : 'Enable'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!accounts.length && !loading && <p className="admin-muted">No accounts found.</p>}
    </section>
    </main>
  </div>;
}
