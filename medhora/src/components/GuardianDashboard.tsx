import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  deleteChildData,
  exportChildData,
  fetchChildLearningSummary,
  fetchLinkedChildren,
  linkChildByCode,
  setChildConsent,
  type ChildLearningSummary,
  type GuardianExportResult,
  type LinkedChild,
} from '../lib/guardianApi';
import ParentProgress from './ParentProgress';

type Props = {
  user: User;
  onSignOut: () => void;
};

function hasAnalyticsConsent(child: LinkedChild): boolean {
  return child.scopes.includes('analytics') || child.scopes.includes('all');
}


export function GuardianDashboard({ user, onSignOut }: Props) {
  const [children, setChildren] = useState<LinkedChild[]>([]);
  const [summaries, setSummaries] = useState<Record<string, ChildLearningSummary | null>>({});
  const [summaryErrors, setSummaryErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [exportResult, setExportResult] = useState<GuardianExportResult | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);

  const loadChildren = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLinkedChildren(user);
      setChildren(data.children);
      const eligible = data.children.filter(hasAnalyticsConsent);
      const results = await Promise.all(eligible.map(async (child) => {
        try {
          return [child.learnerId, await fetchChildLearningSummary(user, child.learnerId)] as const;
        } catch (cause) {
          return [child.learnerId, cause instanceof Error ? cause.message : 'Learning summary is unavailable.'] as const;
        }
      }));
      const nextSummaries: Record<string, ChildLearningSummary | null> = {};
      const nextErrors: Record<string, string> = {};
      for (const [learnerId, result] of results) {
        if (typeof result === 'string') {
          nextSummaries[learnerId] = null;
          nextErrors[learnerId] = result;
        } else {
          nextSummaries[learnerId] = result;
        }
      }
      setSummaries(nextSummaries);
      setSummaryErrors(nextErrors);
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
      setNotice('Child account linked. Choose the consent settings below when you are ready.');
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
      const nextGranted = !hasAnalyticsConsent(child);
      await setChildConsent(user, child.learnerId, 'all', nextGranted);
      setConfirmWithdrawId(null);
      setNotice(nextGranted
        ? 'Practice and progress details are now on for this child.'
        : 'Consent withdrawn. Practice is paused for this child until you turn it back on.');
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
    <main className="guardian-shell" aria-label="Parent dashboard">
      <div className="container guardian-container">
        <header className="guardian-page-heading">
          <div>
            <p className="eyebrow">FAMILY LEARNING SPACE</p>
            <h1>Parent Dashboard</h1>
            <p>See learning activity, celebrate progress and choose helpful next steps.</p>
          </div>
          <button type="button" className="button-secondary" onClick={onSignOut}>Sign out</button>
        </header>

        {error ? <p className="admin-error" role="alert">{error}</p> : null}
        {notice ? <p className="guardian-notice" role="status">{notice}</p> : null}

        <section className="guardian-link-panel">
          <div><p className="eyebrow">LINK A LEARNER</p><h2>Connect your child’s learning space</h2><p>Enter the one-time code shown in the child’s MEDHORA account.</p></div>
          <form onSubmit={handleLink}>
            <label className="sr-only" htmlFor="guardian-link-code">Child link code</label>
            <input id="guardian-link-code" type="text" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter 6-character child code" maxLength={12} disabled={busy}/>
            <button type="submit" className="button-primary" disabled={busy}>{busy ? 'Please wait…' : 'Link child'}</button>
          </form>
        </section>

        <section className="guardian-children-section">
          <div className="guardian-section-heading"><div><p className="eyebrow">YOUR FAMILY</p><h2>Children’s learning</h2></div><span>{children.length} linked {children.length === 1 ? 'child' : 'children'}</span></div>
          {loading ? <p className="guardian-empty-state">Loading your linked children…</p> : null}
          {!loading && children.length === 0 ? (
            <div className="guardian-empty-state"><span aria-hidden="true">✦</span><h3>Your family learning space starts here</h3><p>Ask your child to sign in, open their consent panel and share the link code shown there.</p></div>
          ) : null}

          <div className="guardian-child-list">
            {children.map((child) => (
              <article className="guardian-child-card" key={child.learnerId}>
                <div className="guardian-child-heading">
                  <div><span className="guardian-child-avatar" aria-hidden="true">✦</span><div><h3>{child.fullName ?? 'Student account'}</h3><p>{child.primaryLevel ? 'Primary ' + child.primaryLevel : 'Level not set'}{child.mathsPathway ? ' · ' + child.mathsPathway : ''}</p></div></div>
                  <span className={hasAnalyticsConsent(child) ? 'guardian-consent is-active' : 'guardian-consent'}>Practice is {child.consentActive ? 'on' : 'paused'} · Progress details are {hasAnalyticsConsent(child) ? 'on' : 'off'}</span>
                </div>

                {hasAnalyticsConsent(child) ? (
                  summaries[child.learnerId] ? <ParentProgress summary={summaries[child.learnerId]!} learnerName={child.fullName ?? 'Learner'}/> :
                    <p className="guardian-empty-inline" role="status">{summaryErrors[child.learnerId] ?? 'Loading saved learning insights…'}</p>
                ) : (
                  <div className="guardian-consent-prompt"><strong>Progress details are off for this child.</strong><p>Turn on practice and progress details to see topics practised, recent activity and the weekly summary. You can switch this off again at any time.</p></div>
                )}

                <div className="guardian-child-actions">
                  {hasAnalyticsConsent(child) ? (
                    confirmWithdrawId === child.learnerId ? (
                      <>
                        <button type="button" className="button-primary" onClick={() => void handleToggleConsent(child)} disabled={busy}>
                          Yes, stop practice
                        </button>
                        <button type="button" className="button-secondary" onClick={() => setConfirmWithdrawId(null)} disabled={busy}>
                          Keep practice on
                        </button>
                      </>
                    ) : (
                      <button type="button" className="button-primary" onClick={() => setConfirmWithdrawId(child.learnerId)} disabled={busy}>
                        Withdraw consent
                      </button>
                    )
                  ) : (
                    <button type="button" className="button-primary" onClick={() => void handleToggleConsent(child)} disabled={busy}>
                      Turn on practice and progress details
                    </button>
                  )}
                  <button type="button" className="button-secondary" onClick={() => void handleExport(child.learnerId)} disabled={busy}>Export data</button>
                  {confirmDeleteId === child.learnerId ? (
                    <button type="button" className="button-secondary" onClick={() => void handleDelete(child.learnerId)} disabled={busy}>Confirm delete</button>
                  ) : (
                    <button type="button" className="button-secondary" onClick={() => setConfirmDeleteId(child.learnerId)} disabled={busy}>Delete data</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {exportResult ? (
          <section className="guardian-export" aria-label="Exported child data">
            <h2>Exported data</h2>
            <pre>{JSON.stringify(exportResult, null, 2)}</pre>
          </section>
        ) : null}
      </div>
    </main>
  );
}
