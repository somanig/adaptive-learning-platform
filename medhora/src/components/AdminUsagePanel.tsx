import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest, type AdminUsageReport } from '../lib/api';

// TASK-084. The weekly usage watch an administrator reads: what the platform
// recorded this week, next to the weekly budget for it, plus where the real
// provider usage lives. It shows numbers the application can prove and never
// invents a Cloudflare or Turso figure.

function weekLabel(report: AdminUsageReport): string {
  const start = new Date(report.weekStart);
  const end = new Date(new Date(report.weekEnd).getTime() - 1);
  return `${start.toLocaleDateString()} to ${end.toLocaleDateString()}`;
}

function barColour(percent: number | null): string {
  if (percent === null) return '#9aa5b1';
  if (percent >= 90) return '#e03131';
  if (percent >= 70) return '#f08c00';
  return '#2f9e44';
}

export default function AdminUsagePanel({ user }: { user: User }) {
  const [report, setReport] = useState<AdminUsageReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medhoraRequest<AdminUsageReport>(user, '/api/admin/usage');
      if (!Array.isArray(data?.lines)) throw new Error('The usage report came back in an unexpected shape.');
      setReport(data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Usage could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  return (
    <section className="admin-panel" aria-labelledby="usage-watch-heading">
      <h2 id="usage-watch-heading">Weekly usage watch</h2>
      <p>What the platform recorded this week, against the weekly budget for each activity. Provider quotas are listed underneath because only their own dashboards know the real usage.</p>
      {loading && <p role="status">Loading usage…</p>}
      {error && <>
        <p role="alert">{error}</p>
        <button className="admin-text-button" onClick={() => void load()}>Try again</button>
      </>}
      {!loading && !error && report && (
        <>
          <p><strong>Week:</strong> <span data-testid="usage-week">{weekLabel(report)}</span></p>
          {report.lines.every((line) => line.used === 0) && <p>Nothing has been recorded yet this week.</p>}
          <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th scope="col">Activity</th><th scope="col">This week</th><th scope="col">Weekly budget</th><th scope="col">Used</th></tr>
            </thead>
            <tbody>
              {report.lines.map((line) => (
                <tr key={line.counter} data-testid={`usage-${line.counter}`}>
                  <th scope="row">{line.label}</th>
                  <td>{line.used === null ? 'not counted' : line.used.toLocaleString()}</td>
                  <td>{line.limit === null ? 'none set' : line.limit.toLocaleString()}</td>
                  <td>
                    {line.percent === null ? <span>{line.note ?? '—'}</span> : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: 1, height: 8, background: '#e9ecef', borderRadius: 4, minWidth: 60 }}>
                          <span style={{ display: 'block', width: `${Math.min(100, line.percent)}%`, height: 8, borderRadius: 4, background: barColour(line.percent) }} />
                        </span>
                        <span>{line.percent}%</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <h3>Provider quotas</h3>
          <ul>
            {report.providerQuotas.map((quota) => (
              <li key={quota.name}><strong>{quota.name}:</strong> {quota.quota} — <span>{quota.where}</span></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
