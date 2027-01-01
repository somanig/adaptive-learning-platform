import { useCallback, useEffect, useMemo, useState } from 'react';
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

type Props = { user: User; onSignOut: () => void };
type Tab = 'overview' | 'progress' | 'strengths' | 'support' | 'weekly' | 'logins' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'progress', label: 'Progress' },
  { id: 'strengths', label: 'Strengths' },
  { id: 'support', label: 'Needs support' },
  { id: 'weekly', label: 'This week' },
  { id: 'logins', label: 'Login history' },
  { id: 'settings', label: 'Settings' },
];

function EmptyPanel({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#c8d8ed] bg-[#f7fbff] p-6">
      <h3 className="text-base font-semibold text-[#20344d]">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-[#53677f]">{detail}</p>
    </div>
  );
}

export function GuardianDashboard({ user, onSignOut }: Props) {
  const [children, setChildren] = useState<LinkedChild[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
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
      setSelectedId((current) => current && data.children.some((child) => child.learnerId === current)
        ? current : data.children[0]?.learnerId ?? '');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load linked children.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void loadChildren(); }, [loadChildren]);

  const child = useMemo(
    () => children.find((item) => item.learnerId === selectedId) ?? null,
    [children, selectedId],
  );

  async function handleLink(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) { setError('Enter the 6-character code shown on your child’s screen.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await linkChildByCode(user, trimmed);
      setCode(''); setNotice('Child account linked. Select the child to view their parent space.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not link child account.');
    } finally { setBusy(false); }
  }

  async function handleToggleConsent() {
    if (!child) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const nextGranted = !child.consentActive;
      await setChildConsent(user, child.learnerId, 'all', nextGranted);
      setNotice(nextGranted ? 'Consent granted.' : 'Consent withdrawn.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update consent.');
    } finally { setBusy(false); }
  }

  async function handleExport() {
    if (!child) return;
    setBusy(true); setError(''); setNotice('');
    try {
      setExportResult(await exportChildData(user, child.learnerId));
      setNotice('Data export ready.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not export child data.');
    } finally { setBusy(false); }
  }

  async function handleDelete() {
    if (!child) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await deleteChildData(user, child.learnerId);
      setConfirmDeleteId(null); setExportResult(null);
      setNotice('Child data deleted.');
      await loadChildren();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete child data.');
    } finally { setBusy(false); }
  }

  return (
    <main className="page-shell" aria-label="Guardian dashboard">
      <div className="container" style={{ maxWidth: '1120px', margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <p className="eyebrow">MEDHORA · Parent space</p>
            <h1 style={{ marginBottom: '4px' }}>Your child’s learning</h1>
            <p className="muted-copy">A clear view of learning progress, practice and recent activity.</p>
          </div>
          <button type="button" className="button-secondary" onClick={onSignOut}>Sign out</button>
        </header>

        <form onSubmit={handleLink} style={{ marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <label htmlFor="guardian-link-code" className="sr-only">Child link code</label>
          <input id="guardian-link-code" type="text" value={code} onChange={(e) => setCode(e.target.value)}
            placeholder="Enter 6-character child code" maxLength={12} disabled={busy}
            style={{ flex: '1 1 220px', padding: '11px 13px', borderRadius: '11px', border: '1px solid #cbd8e8' }} />
          <button type="submit" className="button-primary" disabled={busy}>Link child</button>
        </form>

        {error ? <p className="form-error" role="alert" style={{ marginTop: '12px' }}>{error}</p> : null}
        {notice ? <p className="muted-copy" role="status" style={{ marginTop: '12px', color: '#17634d' }}>{notice}</p> : null}

        {loading ? <p className="muted-copy" style={{ marginTop: '24px' }}>Loading linked children…</p> : null}
        {!loading && children.length === 0 ? (
          <section style={{ marginTop: '24px' }}>
            <EmptyPanel title="Link your child to get started" detail="Once your child shares their account link code, enter it above. Their learning overview and parent controls will appear here." />
          </section>
        ) : null}

        {child ? (
          <>
            <section style={{ marginTop: '24px', padding: '18px 20px', borderRadius: '18px', background: 'linear-gradient(110deg,#e9f8f2,#edf5ff)', border: '1px solid #d6e8e4' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <p className="eyebrow">Selected child</p>
                  <h2 style={{ margin: '2px 0 4px' }}>{child.fullName ?? 'Student account'}</h2>
                  <p className="muted-copy">{child.primaryLevel ? `Primary ${child.primaryLevel}` : 'Level not set'}{child.mathsPathway ? ` · ${child.mathsPathway}` : ''}</p>
                </div>
                <label style={{ display: 'grid', gap: '5px', fontSize: '12px', fontWeight: 600 }}>
                  Switch child
                  <select aria-label="Select child" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setExportResult(null); }}
                    style={{ minWidth: '190px', padding: '10px', borderRadius: '10px', border: '1px solid #cbd8e8', background: '#fff' }}>
                    {children.map((item) => <option key={item.learnerId} value={item.learnerId}>{item.fullName ?? 'Student account'}</option>)}
                  </select>
                </label>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                <span className="muted-copy">Parent consent: <strong>{child.consentActive ? 'Active' : 'Not active'}</strong></span>
                <span className="muted-copy">Linked: <strong>{new Date(child.linkedAt).toLocaleDateString()}</strong></span>
              </div>
            </section>

            <nav aria-label="Parent dashboard sections" style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '16px 0 10px', borderBottom: '1px solid #e3eaf2' }}>
              {TABS.map((item) => (
                <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-current={tab === item.id ? 'page' : undefined}
                  className={tab === item.id ? 'button-primary' : 'button-secondary'}
                  style={{ whiteSpace: 'nowrap' }}>{item.label}</button>
              ))}
            </nav>

            <section style={{ marginTop: '20px' }} aria-live="polite">
              {tab === 'overview' ? (
                <div style={{ display: 'grid', gap: '14px', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
                  <EmptyPanel title="Learning progress" detail="Topic-by-topic progress will appear here when the parent reporting feed is connected." />
                  <EmptyPanel title="Recent learning" detail="Completed practice and learning sessions will be summarised here. No activity is invented or estimated." />
                  <EmptyPanel title="This week" detail="Weekly learning time and topics practised will be shown from recorded activity." />
                </div>
              ) : null}
              {tab === 'progress' ? <EmptyPanel title="Topic progress" detail="This section is ready for the child’s recorded topic evidence, including developing, approaching independence and independently demonstrated understanding. The current guardian API does not yet provide this reporting data." /> : null}
              {tab === 'strengths' ? <EmptyPanel title="Emerging strengths" detail="Strengths will be identified from repeated, varied evidence of independent understanding—not a single correct answer or a global score. No child learning evidence is currently available through this parent view." /> : null}
              {tab === 'support' ? <EmptyPanel title="Areas needing support" detail="This section will show topics to revisit, recurring misconceptions and suggested next practice. It will only display patterns supported by recorded attempts." /> : null}
              {tab === 'weekly' ? <EmptyPanel title="Weekly learning activity" detail="A dated list of topics, practice methods, completed activities and learning time will appear here once the reporting feed is available." /> : null}
              {tab === 'logins' ? <EmptyPanel title="Login history" detail="Login dates and times are not currently exposed by the authentication/reporting service. This section will remain empty until a reliable login audit is implemented; last activity will not be guessed from practice timestamps." /> : null}
              {tab === 'settings' ? (
                <div style={{ display: 'grid', gap: '14px' }}>
                  <section style={{ border: '1px solid #dce5ef', borderRadius: '16px', padding: '18px', background: '#fff' }}>
                    <h3>Child permissions</h3>
                    <p className="muted-copy" style={{ margin: '6px 0 14px' }}>Manage the consent that allows the platform to process your child’s learning data.</p>
                    <button type="button" className="button-primary" onClick={() => void handleToggleConsent()} disabled={busy}>
                      {child.consentActive ? 'Withdraw consent' : 'Give consent'}
                    </button>
                  </section>
                  <section style={{ border: '1px solid #dce5ef', borderRadius: '16px', padding: '18px', background: '#fff' }}>
                    <h3>Child data</h3>
                    <p className="muted-copy" style={{ margin: '6px 0 14px' }}>Export a copy of the linked child’s data or request deletion.</p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button type="button" className="button-secondary" onClick={() => void handleExport()} disabled={busy}>Export data</button>
                      {confirmDeleteId === child.learnerId ? (
                        <button type="button" className="button-secondary" onClick={() => void handleDelete()} disabled={busy}>Confirm delete</button>
                      ) : (
                        <button type="button" className="button-secondary" onClick={() => setConfirmDeleteId(child.learnerId)} disabled={busy}>Delete data</button>
                      )}
                    </div>
                    {exportResult ? <pre aria-label="Exported child data" style={{ marginTop: '14px', padding: '12px', background: '#f7f9fc', borderRadius: '10px', overflowX: 'auto', fontSize: '12px' }}>{JSON.stringify(exportResult, null, 2)}</pre> : null}
                  </section>
                </div>
              ) : null}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
