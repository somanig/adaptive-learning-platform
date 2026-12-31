import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Card, Loading } from '../ui';

interface AuditRow {
  action: string;
  target: string;
  actor: string;
  at: string;
}

export function AdminAudit(): JSX.Element {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const result = await api<{ entries: AuditRow[] }>('/api/admin/audit?limit=100');
        setRows(result.entries);
      } catch (error) {
        setProblem(errorMessage(error));
      }
    })();
  }, []);

  if (problem) return <Alert tone="bad">{problem}</Alert>;
  if (!rows) return <Loading what="the audit log" />;

  return (
    <>
      <h1>Audit</h1>
      <Card
        title="Recent actions"
        subtitle="Actions, opaque references and times only. No names, emails, ages, answers or learner data are stored here."
      >
        <table>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Action</th>
              <th scope="col">Reference</th>
              <th scope="col">Actor</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.at}-${row.action}-${row.target}`}>
                <td>{new Date(row.at).toLocaleString()}</td>
                <td>{row.action}</td>
                <td>{row.target}</td>
                <td>{row.actor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
