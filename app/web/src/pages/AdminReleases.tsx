import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, ConfirmButton, Loading } from '../ui';

interface ReleaseRow {
  id: string;
  targetType: string;
  targetId: string;
  actorUserId: string;
  status: string;
  at: string;
}

interface ObjectiveRow {
  id: string;
  code: string;
  title: string;
  level: string;
  status: string;
}

export function AdminReleases(): JSX.Element {
  const [releases, setReleases] = useState<ReleaseRow[] | null>(null);
  const [objectives, setObjectives] = useState<ObjectiveRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const [releaseResult, objectiveResult] = await Promise.all([
        api<{ releases: ReleaseRow[] }>('/api/admin/releases?limit=50'),
        api<{ objectives: ObjectiveRow[] }>('/api/content/objectives'),
      ]);
      setReleases(releaseResult.releases);
      setObjectives(objectiveResult.objectives);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const withdraw = (objectiveId: string): void => {
    void (async () => {
      setProblem(null);
      setNotice(null);
      try {
        await api('/api/admin/withdraw', { method: 'POST', body: { objectiveId } });
        setNotice('Withdrawn. Children can no longer see those questions.');
        await load();
      } catch (error) {
        setProblem(errorMessage(error));
      }
    })();
  };

  if (!releases) return <Loading what="releases" />;

  const released = objectives.filter((objective) => objective.status === 'released');

  return (
    <>
      <h1>Releases</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card title="Released now" subtitle="Withdrawing writes a separate record and hides the questions at once.">
        {released.length === 0 ? (
          <p>Nothing is released.</p>
        ) : (
          <ul className="list">
            {released.map((objective) => (
              <li key={objective.id}>
                <div className="row">
                  <span>
                    <strong>{objective.title}</strong> <span className="muted">({objective.code})</span>
                  </span>
                  <ConfirmButton
                    label="Withdraw"
                    confirmLabel="Yes, withdraw now"
                    tone="danger"
                    onConfirm={() => withdraw(objective.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Release history" subtitle="Each record names the actor and the time.">
        <table>
          <thead>
            <tr>
              <th scope="col">Target</th>
              <th scope="col">Status</th>
              <th scope="col">Actor</th>
              <th scope="col">When</th>
            </tr>
          </thead>
          <tbody>
            {releases.map((release) => (
              <tr key={release.id}>
                <td>
                  {release.targetType} {release.targetId}
                </td>
                <td>{release.status}</td>
                <td>{release.actorUserId}</td>
                <td>{new Date(release.at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="Sign off and release a check" subtitle="Reviews happen in the review area.">
        <a className="button" href="/reviewer">
          Open review
        </a>
      </Card>
    </>
  );
}
