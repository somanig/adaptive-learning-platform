import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  deleteChildData,
  exportChildData,
  fetchLinkedChildren,
  linkChildByCode,
  setChildConsent,
  type GuardianExportResult,
  type LinkedChild,
} from '../lib/guardianApi';

type Props = {
  user: User;
  onSignOut: () => void;
};

export function GuardianDashboard({ user, onSignOut }: Props) {
  const [children, setChildren] = useState<LinkedChild[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [exportResult, setExportResult] = useState<GuardianExportResult | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadChildren = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLinkedChildren(user);
      setChildren(data.children);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load linked children.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadChildren();
  }, [loadChildren]);

  async function handleLink(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError('Enter the 6-character code shown on your child’s screen.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await linkChildByCode(user, trimmed);
      setCode('');
      setNotice('Child account linked. Turn on consent below when you are ready.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not link child account.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleConsent(child: LinkedChild) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const nextGranted = !child.consentActive;
      await setChildConsent(user, child.learnerId, 'all', nextGranted);
      setNotice(nextGranted ? 'Consent granted.' : 'Consent withdrawn.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update consent.');
    } finally {
      setBusy(false);
    }
  }

  async function handleExport(learnerId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await exportChildData(user, learnerId);
      setExportResult(data);
      setNotice('Data export ready.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not export child data.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(learnerId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await deleteChildData(user, learnerId);
      setConfirmDeleteId(null);
      setExportResult(null);
      setNotice('Child data deleted.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete child data.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-shell" aria-label="Guardian dashboard">
      <div className="container narrow-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            <p className="eyebrow">Guardian space</p>
            <h1>Manage child link &amp; consent</h1>
          </div>
          <button type="button" className="button-secondary" onClick={onSignOut}>
            Sign out
          </button>
        </div>

        <form onSubmit={handleLink} style={{ marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <label htmlFor="guardian-link-code" className="sr-only">
            Child link code
          </label>
          <input
            id="guardian-link-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter 6-character child code"
            maxLength={12}
            disabled={busy}
            style={{ flex: '1 1 200px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #d9d0e8' }}
          />
          <button type="submit" className="button-primary" disabled={busy}>
            Link child
          </button>
        </form>

        {error ? <p className="form-error" role="alert" style={{ marginTop: '12px' }}>{error}</p> : null}
        {notice ? <p className="muted-copy" role="status" style={{ marginTop: '12px', color: '#4c1d95' }}>{notice}</p> : null}

        <section style={{ marginTop: '28px' }}>
          <h2>Linked children</h2>
          {loading ? <p className="muted-copy">Loading linked children...</p> : null}
          {!loading && children.length === 0 ? (
            <p className="muted-copy">No children linked yet. Ask your child to sign in and share their link code.</p>
          ) : null}
          <div style={{ display: 'grid', gap: '14px', marginTop: '12px' }}>
            {children.map((child) => (
              <div
                key={child.learnerId}
                style={{ padding: '16px', border: '1px solid #e5dcf3', borderRadius: '14px', background: '#fff' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <strong>{child.fullName ?? 'Student account'}</strong>
                    <p className="muted-copy" style={{ margin: '4px 0 0' }}>
                      {child.primaryLevel ? `Primary ${child.primaryLevel}` : 'Level not set'}
                      {child.mathsPathway ? ` · ${child.mathsPathway}` : ''}
                      {' · '}
                      Consent: <strong>{child.consentActive ? 'Active' : 'Off'}</strong>
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="button-primary"
                      onClick={() => void handleToggleConsent(child)}
                      disabled={busy}
                    >
                      {child.consentActive ? 'Withdraw consent' : 'Give consent'}
                    </button>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => void handleExport(child.learnerId)}
                      disabled={busy}
                    >
                      Export data
                    </button>
                    {confirmDeleteId === child.learnerId ? (
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => void handleDelete(child.learnerId)}
                        disabled={busy}
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => setConfirmDeleteId(child.learnerId)}
                        disabled={busy}
                      >
                        Delete data
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {exportResult ? (
          <section style={{ marginTop: '24px' }} aria-label="Exported child data">
            <h2>Exported data</h2>
            <pre style={{ padding: '12px', background: '#faf8ff', borderRadius: '10px', overflowX: 'auto', fontSize: '12px' }}>
              {JSON.stringify(exportResult, null, 2)}
            </pre>
          </section>
        ) : null}
      </div>
    </main>
  );
}
