import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  medhoraRequest, type AuditChange, type AuditFamily, type AuditFamilyFilter,
} from '../lib/api';

const FILTERS: readonly { value: AuditFamilyFilter; label: string }[] = [
  { value: 'all', label: 'All changes' },
  { value: 'role', label: 'Roles' },
  { value: 'link', label: 'Links' },
  { value: 'release', label: 'Releases' },
  { value: 'report', label: 'Reports' },
];

const FAMILY_LABELS: Record<AuditFamily, string> = {
  role: 'Role', link: 'Link', release: 'Release', report: 'Report',
};

const ACTION_LABELS: Record<string, string> = {
  'user.role_assigned': 'Role assigned',
  'user.role_refused': 'Enrollment denied',
  'user.role_changed': 'Role changed',
  'user.enabled_changed': 'Account setting changed',
  'guardian.link_created': 'Child linked',
  'guardian.link_revoked': 'Link revoked',
  'guardian.consent_granted': 'Consent given',
  'guardian.consent_withdrawn': 'Consent withdrawn',
  release: 'Topic released',
  withdraw: 'Topic withdrawn',
  publish: 'Topic published',
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/** Role, link, release and report changes for the admin screen, newest first. */
export default function AuditTrailPanel({ user }: { user: User }) {
  const [family, setFamily] = useState<AuditFamilyFilter>('all');
  const [changes, setChanges] = useState<AuditChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await medhoraRequest<{ changes: AuditChange[] }>(user, '/api/admin/audit?family=' + family);
      setChanges(result.changes ?? []);
      setError('');
    } catch (cause) {
      setChanges([]);
      setError(cause instanceof Error ? cause.message : 'Could not load the change history.');
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [user, family]);

  useEffect(() => { void load(); }, [load]);

  return <section className="admin-panel admin-audit" style={{ maxWidth: 1240, margin: '0 auto 22px' }}>
    <div className="admin-panel-heading"><div><p className="eyebrow">CHANGE HISTORY</p><h2>Audit trail</h2></div><span>{changes.length}</span></div>
    <p className="admin-muted">Role, link, release and report changes, newest first. Each line names the actor and the time.</p>
    <div className="admin-audit-filters" role="group" aria-label="Filter changes by kind">
      {FILTERS.map((filter) => <button type="button" key={filter.value} aria-pressed={family === filter.value} className={family === filter.value ? 'is-selected' : ''} onClick={() => setFamily(filter.value)}>{filter.label}</button>)}
    </div>
    {loading && <p className="admin-muted" role="status">Loading change history…</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    {!loading && !error && !changes.length && loaded && <p className="admin-muted">{family === 'all' ? 'No changes recorded yet.' : `No ${FAMILY_LABELS[family].toLowerCase()} changes recorded yet.`}</p>}
    {changes.length > 0 && <ol className="admin-audit-list">
      {changes.map((entry) => <li key={entry.id}>
        <span className="admin-audit-kind">{FAMILY_LABELS[entry.family] ?? entry.family}</span>
        <strong>{actionLabel(entry.action)}</strong>
        <time dateTime={entry.at} title={entry.at}>{new Date(entry.at).toLocaleString()}</time>
        <small>Actor <code>{entry.actor ?? 'system'}</code>{entry.target ? <span> · Target <code>{entry.target}</code></span> : null}</small>
      </li>)}
    </ol>}
    <button className="admin-text-button" disabled={loading} onClick={() => void load()}>Refresh history</button>
  </section>;
}
