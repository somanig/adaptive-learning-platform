import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Link } from '../router';
import { Alert, Card, Loading } from '../ui';

interface Dashboard {
  counts: {
    usersByRole: Record<string, number>;
    questionsByStatus: Record<string, number>;
    releasedObjectives: number;
    attemptsToday: number;
    openReports: number;
    activeConsents: number;
    tutorExchanges: number;
  };
  monitoring: { requests: number; errors: number; blockedByConsent: number };
}

export function AdminDashboard(): JSX.Element {
  const [data, setData] = useState<Dashboard | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setData(await api<Dashboard>('/api/admin/dashboard'));
      } catch (error) {
        setProblem(errorMessage(error));
      }
    })();
  }, []);

  if (problem) return <Alert tone="bad">{problem}</Alert>;
  if (!data) return <Loading what="the dashboard" />;

  return (
    <>
      <h1>Admin</h1>
      <Card title="People">
        <table>
          <thead>
            <tr>
              <th scope="col">Role</th>
              <th scope="col">Accounts</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.counts.usersByRole).map(([role, total]) => (
              <tr key={role}>
                <td>{role}</td>
                <td>{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="Content">
        <table>
          <thead>
            <tr>
              <th scope="col">Question status</th>
              <th scope="col">Count</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.counts.questionsByStatus).map(([status, total]) => (
              <tr key={status}>
                <td>{status}</td>
                <td>{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          Released objectives: {data.counts.releasedObjectives} · attempts today: {data.counts.attemptsToday} ·
          open reports: {data.counts.openReports} · consents granted: {data.counts.activeConsents} · tutor
          exchanges: {data.counts.tutorExchanges}
        </p>
      </Card>

      <Card title="Where to go next">
        <div className="row">
          <Link to="/admin/users" className="button">
            People and roles
          </Link>
          <Link to="/admin/releases" className="button button-quiet">
            Releases
          </Link>
          <Link to="/admin/flags" className="button button-quiet">
            Switches
          </Link>
          <Link to="/admin/audit" className="button button-quiet">
            Audit
          </Link>
          <Link to="/admin/monitoring" className="button button-quiet">
            Monitoring
          </Link>
        </div>
      </Card>
    </>
  );
}
