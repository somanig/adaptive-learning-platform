import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Loading } from '../ui';

interface UserRow {
  id: string;
  role: string;
  displayName: string;
  enabled: boolean;
  isTest: boolean;
}

const ROLES = ['admin', 'reviewer', 'guardian', 'student'];

export function AdminUsers(): JSX.Element {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const result = await api<{ items: UserRow[] }>('/api/admin/users?limit=50');
      setUsers(result.items);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<string>): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      setNotice(await action());
      await load();
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  if (!users) return <Loading what="people" />;

  return (
    <>
      <h1>People and roles</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}
      <Card subtitle="A role change is written to the audit log with no names or learner data.">
        <table>
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Role</th>
              <th scope="col">On</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>
                  {user.displayName}
                  <span className="muted"> {user.isTest ? '· test account' : ''}</span>
                </td>
                <td>
                  <label className="muted" htmlFor={`role-${user.id}`}>
                    Role for {user.displayName}
                  </label>
                  <select
                    id={`role-${user.id}`}
                    value={user.role}
                    onChange={(event) => {
                      const role = event.target.value;
                      void run(async () => {
                        await api(`/api/admin/users/${user.id}/role`, { method: 'POST', body: { role } });
                        return `${user.displayName} is now ${role}.`;
                      });
                    }}
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </td>
                <td>{user.enabled ? 'Yes' : 'No'}</td>
                <td>
                  <Button
                    tone="quiet"
                    onClick={() =>
                      void run(async () => {
                        await api(`/api/admin/users/${user.id}/enabled`, {
                          method: 'POST',
                          body: { enabled: !user.enabled },
                        });
                        return `${user.displayName} is now ${user.enabled ? 'switched off' : 'switched on'}.`;
                      })
                    }
                  >
                    {user.enabled ? 'Switch off' : 'Switch on'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
