import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Card, Loading } from '../ui';

interface Metrics {
  requests: number;
  errors: number;
  slowRequests: number;
  failedSignIns: number;
  blockedByConsent: number;
  rateLimited: number;
  errorRatePct: number;
  slowRatePct: number;
}

interface AlertState {
  name: string;
  threshold: string;
  value: string;
  firing: boolean;
}

export function AdminMonitoring(): JSX.Element {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [alerts, setAlerts] = useState<AlertState[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const result = await api<{ metrics: Metrics; alerts: AlertState[] }>('/api/admin/monitoring');
        setMetrics(result.metrics);
        setAlerts(result.alerts);
      } catch (error) {
        setProblem(errorMessage(error));
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, []);

  if (problem) return <Alert tone="bad">{problem}</Alert>;
  if (!metrics) return <Loading what="monitoring" />;

  return (
    <>
      <h1>Monitoring</h1>
      <Card title="Since this server started" subtitle="Fixed labels only. Nothing here identifies a person.">
        <table>
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Requests</td>
              <td>{metrics.requests}</td>
            </tr>
            <tr>
              <td>Errors</td>
              <td>
                {metrics.errors} ({metrics.errorRatePct}%)
              </td>
            </tr>
            <tr>
              <td>Slow requests</td>
              <td>
                {metrics.slowRequests} ({metrics.slowRatePct}%)
              </td>
            </tr>
            <tr>
              <td>Failed sign-ins</td>
              <td>{metrics.failedSignIns}</td>
            </tr>
            <tr>
              <td>Blocked by consent</td>
              <td>{metrics.blockedByConsent}</td>
            </tr>
            <tr>
              <td>Rate-limited requests</td>
              <td>{metrics.rateLimited}</td>
            </tr>
          </tbody>
        </table>
      </Card>

      <Card title="Alerts" subtitle="Thresholds are listed for the owner to approve.">
        <table>
          <thead>
            <tr>
              <th scope="col">Alert</th>
              <th scope="col">Threshold</th>
              <th scope="col">Now</th>
              <th scope="col">State</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((alert) => (
              <tr key={alert.name}>
                <td>{alert.name}</td>
                <td>{alert.threshold}</td>
                <td>{alert.value}</td>
                <td>{alert.firing ? 'FIRING' : 'quiet'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
