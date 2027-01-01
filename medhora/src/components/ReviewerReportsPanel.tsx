import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest, type GeneratedReviewItem, type ReviewReports } from '../lib/api';

export default function ReviewerReportsPanel({ user }: { user: User }) {
  const [reports, setReports] = useState<GeneratedReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await medhoraRequest<ReviewReports>(user, '/api/review-reports?limit=20');
      setReports(result.reports ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load reported questions.');
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  return <section className="admin-panel">
    <h2>Reported questions</h2>
    <p className="admin-muted">Generated questions that a student marked for review. This list shows the template and its parameters only, never a child&apos;s account, name or answer.</p>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading && <p className="admin-muted">Loading reported questions…</p>}
    {!loading && !error && !reports.length && <p className="admin-muted">No reported questions.</p>}
    {reports.length > 0 && <ul>
      {reports.map((report) => <li key={report.itemId}>
        <p><strong>{report.itemId}</strong> · objective {report.objectiveId}</p>
        <p>Template: <code>{report.templateId}</code> · version {report.templateVersion} · Served {report.servedCount} time(s)</p>
        <p>Parameters: <code>{JSON.stringify(report.parameters)}</code></p>
      </li>)}
    </ul>}
    <button disabled={loading} onClick={() => void load()}>Refresh reported questions</button>
  </section>;
}
