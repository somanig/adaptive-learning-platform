import { useCallback, useEffect, useState } from 'react';
import ClassRosterImport from './ClassRosterImport';
import type { User } from 'firebase/auth';
import {
  createClass, fetchClassRoster, fetchOwnedClasses, type RosterStudent, type TeacherClass,
} from '../lib/classApi';
import './class-pages.css';

function joinedDate(value: string): string {
  const parsed = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function TeacherClasses({ user }: { user: User }) {
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterStudent[] | null>(null);
  const [rosterError, setRosterError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchOwnedClasses(user);
      setClasses(result.classes ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Classes are unavailable.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function create() {
    setBusy('create');
    setNotice('');
    setError('');
    try {
      const result = await createClass(user, name.trim());
      setName('');
      setNotice(`Class created. Share the join code ${result.class.joinCode} with your learners.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The class could not be created.');
    } finally {
      setBusy('');
    }
  }

  async function toggleRoster(classId: string) {
    if (selectedId === classId) {
      setSelectedId(null);
      setRoster(null);
      setRosterError('');
      return;
    }
    setSelectedId(classId);
    setRoster(null);
    setRosterError('');
    setBusy(`roster-${classId}`);
    try {
      const result = await fetchClassRoster(user, classId);
      setRoster(result.students ?? []);
    } catch (cause) {
      setRosterError(cause instanceof Error ? cause.message : 'The roster is unavailable.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="teacher-section" aria-labelledby="teacher-classes-title">
      <div className="teacher-section-heading">
        <div>
          <p className="eyebrow">YOUR CLASSES</p>
          <h2 id="teacher-classes-title">Classes and rosters</h2>
        </div>
        <span className="teacher-status-pill">{loading ? 'Loading' : `${classes.length} open`}</span>
      </div>
      <p className="teacher-section-copy">
        Create a class and share its join code. A learner who joins appears on the roster with a display name and
        level only. Answers, scores and progress stay private.
      </p>

      <div className="class-form">
        <label>
          <span>Class name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Primary 4 Mathematics"
            maxLength={60}
          />
        </label>
        <button className="button-primary" disabled={busy === 'create' || name.trim().length < 2} onClick={() => void create()}>
          {busy === 'create' ? 'Creating…' : 'Create class'}
        </button>
      </div>

      {notice && <p className="teacher-approved" role="status">{notice}</p>}
      {error && <p className="teacher-error" role="alert">{error}</p>}

      {!loading && classes.length === 0 && !error && (
        <p className="teacher-empty-panel" role="status">No classes yet. Create one and share its join code.</p>
      )}

      {classes.length > 0 && (
        <ul className="class-list">
          {classes.map((classroom) => (
            <li className="class-card" key={classroom.id}>
              <div className="class-card-head">
                <div>
                  <strong>{classroom.name}</strong>
                  <small>{classroom.members} learner{classroom.members === 1 ? '' : 's'} joined</small>
                </div>
                <code>{classroom.joinCode}</code>
                <button
                  className="button-secondary class-roster-button"
                  aria-expanded={selectedId === classroom.id}
                  onClick={() => void toggleRoster(classroom.id)}
                >
                  {selectedId === classroom.id ? 'Hide roster' : 'View roster'}
                </button>
              </div>

              {selectedId === classroom.id && (
                <div className="class-roster" aria-live="polite">
                  {busy === `roster-${classroom.id}` && <p className="class-note" role="status">Loading the roster…</p>}
                  {rosterError && <p className="teacher-error" role="alert">{rosterError}</p>}
                  {!rosterError && roster && roster.length === 0 && (
                    <p className="class-note">No learners have joined yet. Share the code {classroom.joinCode}.</p>
                  )}
                  {!rosterError && roster && roster.length > 0 && (
                    <ul className="class-roster-list">
                      {roster.map((student, index) => (
                        <li key={`${student.displayName}-${student.joinedAt}-${index}`}>
                          <span>{student.displayName}</span>
                          <small>
                            {student.primaryLevel ? `Primary ${student.primaryLevel}` : 'Level not set'}
                            {' · joined '}
                            {joinedDate(student.joinedAt)}
                          </small>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ClassRosterImport user={user} classId={classroom.id} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
