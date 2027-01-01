import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type RoomDetail, type StudyOverview } from '../lib/featuresApi';
import './StudyCircleView.css';

type Notice = { tone: 'ok' | 'error'; text: string };

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return 'M';
  return parts.map((part) => part.charAt(0).toUpperCase()).join('');
}

function memberLabel(count: number): string {
  return `${count} ${count === 1 ? 'member' : 'members'}`;
}

// Room messages arrive as SQLite datetimes ("YYYY-MM-DD HH:MM:SS", UTC).
function formatTime(value: string): string {
  const trimmed = value.trim();
  const iso = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed) ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return trimmed;
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StudyCircleView(props: { user: User }) {
  const { user } = props;

  const [overview, setOverview] = useState<StudyOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState('');
  const [copied, setCopied] = useState(false);

  const [friendCode, setFriendCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomTopic, setRoomTopic] = useState('');
  const [joinCode, setJoinCode] = useState('');

  const [openRoomId, setOpenRoomId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [draft, setDraft] = useState('');

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      setError('');
      try {
        const data = await featuresApi.study(user);
        setOverview(data);
      } catch (cause) {
        setError(errorMessage(cause, 'Could not load your study circle.'));
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const openRoom = useCallback(
    async (id: string) => {
      setOpenRoomId(id);
      setRoom(null);
      setRoomError('');
      setRoomLoading(true);
      try {
        const detail = await featuresApi.room(user, id);
        setRoom(detail);
      } catch (cause) {
        setRoomError(errorMessage(cause, 'Could not open this room.'));
      } finally {
        setRoomLoading(false);
      }
    },
    [user],
  );

  function backToCircle() {
    setOpenRoomId(null);
    setRoom(null);
    setRoomError('');
    setDraft('');
    void load(true);
  }

  async function copyCode() {
    if (!overview) return;
    try {
      await navigator.clipboard.writeText(overview.code);
      setCopied(true);
      setNotice({ tone: 'ok', text: 'Friend code copied. Paste it into a message to your friend.' });
    } catch {
      setCopied(false);
      setNotice({ tone: 'error', text: 'Copying did not work. Select the code and copy it yourself.' });
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = friendCode.trim().toUpperCase();
    if (!code) {
      setNotice({ tone: 'error', text: 'Enter your friend’s code before inviting them.' });
      return;
    }
    setPending('invite');
    setNotice(null);
    try {
      const result = await featuresApi.inviteFriend(user, code);
      setFriendCode('');
      setNotice({ tone: 'ok', text: `Invite sent to ${result.name}. They will see it in their circle.` });
      await load(true);
    } catch (cause) {
      setNotice({ tone: 'error', text: errorMessage(cause, 'Could not send that invite.') });
    } finally {
      setPending('');
    }
  }

  async function respond(id: string, accept: boolean) {
    setPending(`respond-${id}`);
    setNotice(null);
    try {
      await featuresApi.respondInvite(user, id, accept);
      setNotice({
        tone: 'ok',
        text: accept ? 'Invite accepted. They are now in your circle.' : 'Invite declined.',
      });
      await load(true);
    } catch (cause) {
      setNotice({ tone: 'error', text: errorMessage(cause, 'Could not answer that invite.') });
    } finally {
      setPending('');
    }
  }

  async function remove(id: string, name: string) {
    setPending(`remove-${id}`);
    setNotice(null);
    try {
      await featuresApi.removeFriend(user, id);
      setNotice({ tone: 'ok', text: `${name} is no longer in your circle.` });
      await load(true);
    } catch (cause) {
      setNotice({ tone: 'error', text: errorMessage(cause, 'Could not remove that friend.') });
    } finally {
      setPending('');
    }
  }

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = roomName.trim();
    if (!name) {
      setNotice({ tone: 'error', text: 'Give your room a name before creating it.' });
      return;
    }
    setPending('create-room');
    setNotice(null);
    try {
      const topic = roomTopic.trim();
      const result = await featuresApi.createRoom(user, topic ? { name, topic } : { name });
      setRoomName('');
      setRoomTopic('');
      setNotice({
        tone: 'ok',
        text: `${result.room.name} is ready. Share room code ${result.room.code} with your friends.`,
      });
      await load(true);
      await openRoom(result.room.id);
    } catch (cause) {
      setNotice({ tone: 'error', text: errorMessage(cause, 'Could not create that room.') });
    } finally {
      setPending('');
    }
  }

  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setNotice({ tone: 'error', text: 'Enter the room code you were given.' });
      return;
    }
    setPending('join-room');
    setNotice(null);
    try {
      const result = await featuresApi.joinRoom(user, code);
      setJoinCode('');
      setNotice({ tone: 'ok', text: `You joined ${result.name}.` });
      await load(true);
      await openRoom(result.roomId);
    } catch (cause) {
      setNotice({ tone: 'error', text: errorMessage(cause, 'Could not join that room.') });
    } finally {
      setPending('');
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    const roomId = room?.room.id ?? openRoomId;
    if (!body || !roomId) return;
    setPending('send');
    setRoomError('');
    try {
      const detail = await featuresApi.sendRoomMessage(user, roomId, body);
      setRoom(detail);
      setDraft('');
    } catch (cause) {
      setRoomError(errorMessage(cause, 'Could not send your message.'));
    } finally {
      setPending('');
    }
  }

  if (openRoomId) {
    return (
      <div className="mh-circle">
        <div className="mh-circle-room-head">
          <div>
            <p className="mh-eyebrow">STUDY ROOM</p>
            <h1 className="mh-circle-room-title">{room?.room.name ?? 'Study room'}</h1>
          </div>
          <button type="button" className="mh-outline-button" onClick={backToCircle}>
            ← Back to circle
          </button>
        </div>

        {room && (
          <div className="mh-circle-room-meta">
            <span className="mh-circle-pill">Code {room.room.code}</span>
            <span className="mh-circle-pill">{memberLabel(room.room.members)}</span>
            {room.room.topic && <span className="mh-circle-pill is-soft">{room.room.topic}</span>}
          </div>
        )}

        <section className="mh-card mh-circle-room-card">
          {roomError && (
            <p className="mh-error" role="alert">
              {roomError}
            </p>
          )}

          {roomLoading && (
            <p className="mh-muted" role="status">
              Opening the room…
            </p>
          )}

          {!roomLoading && !room && !roomError && (
            <div className="mh-empty-inline">
              <span aria-hidden="true">◎</span>
              <div>
                <strong>This room did not open</strong>
                <p>Go back to your circle and try the room again.</p>
              </div>
              <button type="button" className="mh-button-primary" onClick={() => void openRoom(openRoomId)}>
                Try again
              </button>
            </div>
          )}

          {room && (
            <>
              <div className="mh-circle-messages" role="log" aria-live="polite" aria-label="Room messages">
                {room.messages.length === 0 ? (
                  <div className="mh-circle-empty">
                    <span aria-hidden="true">✧</span>
                    <div>
                      <strong>No messages yet</strong>
                      <p>Say hello and start working on {room.room.topic ?? 'your maths'} together.</p>
                    </div>
                  </div>
                ) : (
                  room.messages.map((message) => (
                    <article
                      key={message.id}
                      className={message.mine ? 'mh-circle-message is-mine' : 'mh-circle-message'}
                    >
                      <div className="mh-circle-message-meta">
                        <strong>{message.mine ? 'You' : message.name}</strong>
                        <span>{formatTime(message.createdAt)}</span>
                      </div>
                      <p className="mh-circle-message-body">{message.body}</p>
                    </article>
                  ))
                )}
              </div>

              <form className="mh-circle-composer" onSubmit={sendMessage}>
                <label className="mh-circle-label" htmlFor="mh-circle-message">
                  Message
                </label>
                <div className="mh-circle-composer-row">
                  <input
                    id="mh-circle-message"
                    className="mh-circle-input"
                    value={draft}
                    maxLength={500}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Share your thinking or ask a question"
                  />
                  <button
                    type="submit"
                    className="mh-button-primary"
                    disabled={pending === 'send' || !draft.trim()}
                  >
                    {pending === 'send' ? 'Sending…' : 'Send'}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    );
  }

  const friends = overview?.friends ?? [];
  const maxFriends = overview?.maxFriends ?? 5;

  return (
    <div className="mh-circle">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">LEARN TOGETHER</p>
        <h1>Study circle</h1>
        <p>Keep up to five friends close and share a room code so you can work on maths together.</p>
      </div>

      {error && (
        <p className="mh-error" role="alert">
          {error}
        </p>
      )}

      {notice && (
        <p className={notice.tone === 'error' ? 'mh-circle-notice is-error' : 'mh-circle-notice is-ok'} role="alert">
          {notice.text}
        </p>
      )}

      {!overview && (
        <section className="mh-card mh-circle-status">
          {loading ? (
            <p className="mh-muted" role="status">
              Loading your study circle…
            </p>
          ) : (
            <div className="mh-empty-inline">
              <span aria-hidden="true">◎</span>
              <div>
                <strong>We could not open your circle</strong>
                <p>{error || 'Check your connection, then try again.'}</p>
              </div>
              <button type="button" className="mh-button-primary" onClick={() => void load()}>
                Try again
              </button>
            </div>
          )}
        </section>
      )}

      {overview && (
        <>
          <section className="mh-card mh-circle-code-card">
            <div className="mh-circle-code-text">
              <p className="mh-eyebrow">YOUR FRIEND CODE</p>
              <input
                className="mh-circle-code"
                readOnly
                value={overview.code}
                aria-label="Your friend code"
                onFocus={(event) => event.currentTarget.select()}
              />
              <p className="mh-muted">
                Share this code with a friend. They type it in their own circle to send you an invite.
              </p>
            </div>
            <div className="mh-circle-code-actions">
              <button type="button" className="mh-outline-button" onClick={() => void copyCode()}>
                {copied ? 'Copied' : 'Copy code'}
              </button>
              <span className="mh-circle-copied" aria-live="polite">
                {copied ? 'Code copied to your clipboard.' : ''}
              </span>
            </div>
          </section>

          <div className="mh-circle-columns">
            <div className="mh-circle-column">
              <section className="mh-card">
                <h2 className="mh-circle-h2">Invite a friend</h2>
                <p className="mh-muted">Ask your friend for their code, then send them an invite.</p>
                <form className="mh-circle-form" onSubmit={invite}>
                  <label className="mh-circle-label" htmlFor="mh-circle-friend-code">
                    Friend’s code
                  </label>
                  <div className="mh-circle-form-row">
                    <input
                      id="mh-circle-friend-code"
                      className="mh-circle-input"
                      value={friendCode}
                      maxLength={12}
                      autoComplete="off"
                      onChange={(event) => setFriendCode(event.target.value.toUpperCase())}
                      placeholder="For example A1B2C3"
                    />
                    <button
                      type="submit"
                      className="mh-button-primary"
                      disabled={pending === 'invite' || !friendCode.trim()}
                    >
                      {pending === 'invite' ? 'Inviting…' : 'Invite'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="mh-card">
                <div className="mh-circle-card-head">
                  <h2 className="mh-circle-h2">Your circle</h2>
                  <span className="mh-circle-count">
                    {friends.length} of {maxFriends} friends
                  </span>
                </div>
                <div className="mh-circle-meter" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, (friends.length / Math.max(1, maxFriends)) * 100)}%` }} />
                </div>

                {friends.length === 0 ? (
                  <div className="mh-empty-inline">
                    <span aria-hidden="true">✧</span>
                    <div>
                      <strong>No friends yet</strong>
                      <p>Share your friend code to start your circle.</p>
                    </div>
                  </div>
                ) : (
                  <ul className="mh-circle-list">
                    {friends.map((friend) => (
                      <li className="mh-circle-row" key={friend.id}>
                        <span className="mh-circle-avatar" aria-hidden="true">
                          {initials(friend.name)}
                        </span>
                        <div className="mh-circle-row-text">
                          <strong>{friend.name}</strong>
                          <small>In your circle</small>
                        </div>
                        <button
                          type="button"
                          className="mh-outline-button"
                          onClick={() => void remove(friend.id, friend.name)}
                          disabled={pending === `remove-${friend.id}`}
                        >
                          {pending === `remove-${friend.id}` ? 'Removing…' : 'Remove'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {overview.incoming.length > 0 && (
                  <div className="mh-circle-block">
                    <h3 className="mh-circle-h3">Invites waiting for you</h3>
                    <ul className="mh-circle-list">
                      {overview.incoming.map((invite) => (
                        <li className="mh-circle-row" key={invite.id}>
                          <span className="mh-circle-avatar" aria-hidden="true">
                            {initials(invite.name)}
                          </span>
                          <div className="mh-circle-row-text">
                            <strong>{invite.name}</strong>
                            <small>Would like to join your circle</small>
                          </div>
                          <div className="mh-circle-row-actions">
                            <button
                              type="button"
                              className="mh-button-primary"
                              onClick={() => void respond(invite.id, true)}
                              disabled={pending === `respond-${invite.id}`}
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              className="mh-outline-button"
                              onClick={() => void respond(invite.id, false)}
                              disabled={pending === `respond-${invite.id}`}
                            >
                              Decline
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {overview.outgoing.length > 0 && (
                  <div className="mh-circle-block">
                    <h3 className="mh-circle-h3">Invites you sent</h3>
                    <ul className="mh-circle-list">
                      {overview.outgoing.map((invite) => (
                        <li className="mh-circle-row" key={invite.id}>
                          <span className="mh-circle-avatar" aria-hidden="true">
                            {initials(invite.name)}
                          </span>
                          <div className="mh-circle-row-text">
                            <strong>{invite.name}</strong>
                            <small>Has not answered yet</small>
                          </div>
                          <span className="mh-circle-tag">Waiting</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>

            <div className="mh-circle-column">
              <section className="mh-card">
                <h2 className="mh-circle-h2">Study rooms</h2>
                <p className="mh-muted">Open a room to read the messages, or start a new one.</p>

                {overview.rooms.length === 0 ? (
                  <div className="mh-empty-inline">
                    <span aria-hidden="true">◎</span>
                    <div>
                      <strong>No rooms yet</strong>
                      <p>Create a room and share its code with your circle.</p>
                    </div>
                  </div>
                ) : (
                  <ul className="mh-circle-room-list">
                    {overview.rooms.map((studyRoom) => (
                      <li key={studyRoom.id}>
                        <button
                          type="button"
                          className="mh-circle-room"
                          onClick={() => void openRoom(studyRoom.id)}
                        >
                          <span className="mh-circle-room-icon" aria-hidden="true">
                            ◎
                          </span>
                          <span className="mh-circle-room-text">
                            <strong>{studyRoom.name}</strong>
                            <small>
                              {studyRoom.topic ?? 'Any topic'} · Code {studyRoom.code}
                            </small>
                          </span>
                          <span className="mh-circle-room-members">{memberLabel(studyRoom.members)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="mh-card">
                <h3 className="mh-circle-h3">Create a room</h3>
                <form className="mh-circle-form" onSubmit={createRoom}>
                  <label className="mh-circle-label" htmlFor="mh-circle-room-name">
                    Room name
                  </label>
                  <input
                    id="mh-circle-room-name"
                    className="mh-circle-input"
                    value={roomName}
                    maxLength={80}
                    onChange={(event) => setRoomName(event.target.value)}
                    placeholder="For example Fractions Friday"
                  />
                  <label className="mh-circle-label" htmlFor="mh-circle-room-topic">
                    Topic (optional)
                  </label>
                  <input
                    id="mh-circle-room-topic"
                    className="mh-circle-input"
                    value={roomTopic}
                    maxLength={80}
                    onChange={(event) => setRoomTopic(event.target.value)}
                    placeholder="For example Comparing fractions"
                  />
                  <button
                    type="submit"
                    className="mh-button-primary"
                    disabled={pending === 'create-room' || !roomName.trim()}
                  >
                    {pending === 'create-room' ? 'Creating…' : 'Create room'}
                  </button>
                </form>
              </section>

              <section className="mh-card">
                <h3 className="mh-circle-h3">Join a room</h3>
                <form className="mh-circle-form" onSubmit={joinRoom}>
                  <label className="mh-circle-label" htmlFor="mh-circle-join-code">
                    Room code
                  </label>
                  <div className="mh-circle-form-row">
                    <input
                      id="mh-circle-join-code"
                      className="mh-circle-input"
                      value={joinCode}
                      maxLength={12}
                      autoComplete="off"
                      onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                      placeholder="For example X9Y8Z7"
                    />
                    <button
                      type="submit"
                      className="mh-button-primary"
                      disabled={pending === 'join-room' || !joinCode.trim()}
                    >
                      {pending === 'join-room' ? 'Joining…' : 'Join'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
