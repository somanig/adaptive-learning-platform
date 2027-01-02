import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';

// TASK-101. A teacher pastes or drops a class list and gets one short code per
// child. The file is checked before anything is written, so a file with a bad line
// adds nothing and the teacher can fix that line and paste it again.

type Entry = { id: string; label: string; joinCode: string; claimed: boolean };
type RosterView = { classId: string; entries: Entry[]; waiting: number; joined: number };

export default function ClassRosterImport({ user, classId }: { user: User; classId: string }) {
  const [view, setView] = useState<RosterView | null>(null);
  const [csv, setCsv] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medhoraRequest<RosterView>(user, `/api/roster?classId=${encodeURIComponent(classId)}`);
      if (!Array.isArray(data?.entries)) throw new Error('The class list came back in an unexpected shape.');
      setView(data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The class list could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user, classId]);

  useEffect(() => { void load(); }, [load]);

  async function importList(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await medhoraRequest<{ added: number; view: RosterView | null }>(user, '/api/roster/import', {
        method: 'POST',
        body: JSON.stringify({ classId, csv }),
      });
      if (data.view) setView(data.view);
      setNotice(`Added ${data.added} learner${data.added === 1 ? '' : 's'} with their own codes.`);
      setCsv('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'That file could not be imported.');
    } finally {
      setBusy(false);
    }
  }

  const waiting = view?.entries.filter((entry) => !entry.claimed) ?? [];
  const joined = view?.entries.filter((entry) => entry.claimed) ?? [];

  return (
    <section className="class-roster-import" aria-labelledby={`roster-import-${classId}`}>
      <h3 id={`roster-import-${classId}`}>Import a class list</h3>
      <p className="class-note">One learner per line, or a file with a name column. Each learner gets a personal code to join with.</p>

      <form onSubmit={(event) => void importList(event)}>
        <label className="sr-only" htmlFor={`roster-csv-${classId}`}>Class list</label>
        <textarea
          id={`roster-csv-${classId}`}
          value={csv}
          onChange={(event) => setCsv(event.target.value)}
          rows={4}
          placeholder={'name\nComet\nMeteor'}
          disabled={busy}
        />
        <button className="button-primary" type="submit" disabled={busy || csv.trim().length === 0}>
          {busy ? 'Importing…' : 'Import list'}
        </button>
      </form>

      {notice && <p className="teacher-approved" role="status">{notice}</p>}
      {error && <p className="teacher-error" role="alert">{error}</p>}
      {loading && <p className="class-note" role="status">Loading the class list…</p>}

      {!loading && view && view.entries.length > 0 && (
        <>
          <p className="class-note" role="status">{waiting.length} waiting · {joined.length} joined</p>
          <ul className="class-roster-list">
            {view.entries.map((entry) => (
              <li key={entry.id} data-testid={`roster-entry-${entry.id}`}>
                <span>{entry.label}</span>
                <code>{entry.claimed ? 'used' : entry.joinCode}</code>
              </li>
            ))}
          </ul>
        </>
      )}

      {!loading && view && view.entries.length === 0 && !error && (
        <p className="class-note">No imported learners yet. Paste a class list above.</p>
      )}
    </section>
  );
}
