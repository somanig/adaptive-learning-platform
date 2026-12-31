import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Loading } from '../ui';

interface FlagRow {
  name: string;
  enabled: boolean;
  updatedAt: string;
}

interface ObjectiveRow {
  id: string;
  code: string;
  title: string;
}

interface FlagsResponse {
  flags: FlagRow[];
  known: string[];
  objectives: ObjectiveRow[];
}

export function AdminFlags(): JSX.Element {
  const [data, setData] = useState<FlagsResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      setData(await api<FlagsResponse>('/api/admin/flags'));
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (name: string, enabled: boolean, scopeType: 'global' | 'objective', scopeId: string | null): void => {
    void (async () => {
      setProblem(null);
      setNotice(null);
      try {
        await api('/api/admin/flags', { method: 'POST', body: { name, enabled, scopeType, scopeId } });
        setNotice(`${name} is now ${enabled ? 'on' : 'off'}.`);
        await load();
      } catch (error) {
        setProblem(errorMessage(error));
      }
    })();
  };

  if (!data) return <Loading what="the switches" />;

  const stateOf = (name: string): boolean => data.flags.find((flag) => flag.name === name)?.enabled ?? false;

  return (
    <>
      <h1>Switches</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}
      <Card
        title="Feature switches"
        subtitle="Every switch is off until an admin turns it on. Every change is audited."
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Switch</th>
              <th scope="col">State</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {data.known.map((name) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{stateOf(name) ? 'on' : 'off'}</td>
                <td>
                  <Button tone="quiet" onClick={() => toggle(name, !stateOf(name), 'global', null)}>
                    Turn {stateOf(name) ? 'off' : 'on'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card
        title="Generated question kill switches"
        subtitle="The global switch stops all generated practice. A per-objective switch stops one objective."
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Objective</th>
              <th scope="col">State</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {data.objectives.map((objective) => {
              const name = `generation.objective.${objective.id}`;
              const on = stateOf(name);
              return (
                <tr key={objective.id}>
                  <td>
                    {objective.title} <span className="muted">({objective.code})</span>
                  </td>
                  <td>{on ? 'on' : 'off (blocked)'}</td>
                  <td>
                    <Button tone="quiet" onClick={() => toggle(name, !on, 'objective', objective.id)}>
                      {on ? 'Stop this objective' : 'Allow this objective'}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
