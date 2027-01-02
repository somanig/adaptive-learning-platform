import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { medhoraRequest } from '../lib/api';

// TASK-092. Friends inside one class. The student asks, the classmate agrees, and
// nothing is shared but the fact of the friendship and the class nickname the
// classmate chose. No message box exists here on purpose.

type Person = { uid: string; label: string };
type Request = { id: string; label: string };
type View = {
  classId: string | null;
  friends: Person[];
  incoming: Request[];
  outgoing: Request[];
  classmates: Person[];
  message: string;
};

export default function FriendsPanel({ user }: { user: User }) {
  const [view, setView] = useState<View | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await medhoraRequest<View>(user, '/api/friends');
      if (!Array.isArray(data?.friends)) throw new Error('Your friends list came back in an unexpected shape.');
      setView(data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your friends list could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function act(path: string, body: Record<string, unknown>, said: string, key: string) {
    setBusy(key);
    setError('');
    setNotice('');
    try {
      const data = await medhoraRequest<{ view?: View }>(user, path, { method: 'POST', body: JSON.stringify(body) });
      if (data?.view) setView(data.view);
      setNotice(said);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'That did not work. Try again.');
    } finally {
      setBusy('');
    }
  }

  if (loading) return <section className="world-panel"><p role="status">Loading your class…</p></section>;

  if (error && !view) {
    return (
      <section className="world-panel">
        <h2>Friends in your class</h2>
        <p role="alert">{error}</p>
        <button className="world-button" onClick={() => void load()}>Try again</button>
      </section>
    );
  }

  if (!view) return null;

  return (
    <section className="world-panel" aria-labelledby="friends-heading">
      <h2 id="friends-heading">Friends in your class</h2>
      <p>{view.message}</p>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}

      {view.incoming.length > 0 && (
        <>
          <h3>Classmates asking to be friends</h3>
          <ul className="world-list">
            {view.incoming.map((request) => (
              <li key={request.id} data-testid={`friend-request-${request.id}`}>
                <span>{request.label}</span>
                <button
                  className="world-button"
                  disabled={busy === request.id}
                  onClick={() => void act('/api/friends/respond', { requestId: request.id, accept: true }, `You and ${request.label} are friends now.`, request.id)}
                >
                  Accept
                </button>
                <button
                  className="world-button-ghost"
                  disabled={busy === request.id}
                  onClick={() => void act('/api/friends/respond', { requestId: request.id, accept: false }, 'Request declined.', request.id)}
                >
                  Not now
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>Your friends ({view.friends.length})</h3>
      {view.friends.length === 0
        ? <p>No friends yet. Ask a classmate below.</p>
        : (
          <ul className="world-list">
            {view.friends.map((friend) => (
              <li key={friend.uid} data-testid={`friend-${friend.uid}`}>{friend.label}</li>
            ))}
          </ul>
        )}

      {view.outgoing.length > 0 && (
        <>
          <h3>Waiting for an answer</h3>
          <ul className="world-list">
            {view.outgoing.map((request) => (
              <li key={request.id} data-testid={`friend-waiting-${request.id}`}>
                <span>{request.label}</span>
                <button
                  className="world-button-ghost"
                  disabled={busy === request.id}
                  onClick={() => void act('/api/friends/cancel', { requestId: request.id }, 'Request cancelled.', request.id)}
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {view.classmates.length > 0 && (
        <>
          <h3>Classmates</h3>
          <ul className="world-list">
            {view.classmates.map((person) => (
              <li key={person.uid} data-testid={`classmate-${person.uid}`}>
                <span>{person.label}</span>
                <button
                  className="world-button"
                  disabled={busy === person.uid}
                  onClick={() => void act('/api/friends/request', { toUid: person.uid }, `Asked ${person.label} to be friends.`, person.uid)}
                >
                  Ask to be friends
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {view.classId === null && <p>Your teacher gives you a join code for your class.</p>}
      <p className="world-note">Friends can only be classmates, and a friendship starts when you both agree. There is no chat here.</p>
    </section>
  );
}
