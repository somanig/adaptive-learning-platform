import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest, type GeneratedReviewItem, type ReviewSamples } from '../lib/api';

export default function ReviewerSamplesPanel({ user }: { user: User }) {
  const [samples, setSamples] = useState<GeneratedReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await medhoraRequest<ReviewSamples>(user, '/api/review-samples?limit=10');
      setSamples(result.samples ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load sample questions.');
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  return <section className="admin-panel">
    <h2>Sample served generated questions</h2>
    <p className="admin-muted">A sample of generated questions that learners were actually served. Check the template and its parameters. This list has no child data.</p>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading && <p className="admin-muted">Loading sample questions…</p>}
    {!loading && !error && !samples.length && <p className="admin-muted">No served generated questions to sample.</p>}
    {samples.length > 0 && <ul>
      {samples.map((sample) => <li key={sample.itemId}>
        <p><strong>{sample.itemId}</strong> · objective {sample.objectiveId}</p>
        <p>Template: <code>{sample.templateId}</code> · version {sample.templateVersion} · Served {sample.servedCount} time(s)</p>
        <p>Parameters: <code>{JSON.stringify(sample.parameters)}</code></p>
      </li>)}
    </ul>}
    <button disabled={loading} onClick={() => void load()}>Refresh sample questions</button>
  </section>;
}
