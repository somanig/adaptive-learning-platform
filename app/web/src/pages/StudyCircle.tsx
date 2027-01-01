import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { useFeatures } from '../features';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Friend {
  id: string;
  displayName: string;
  username: string;
  status: 'pending' | 'accepted' | 'declined';
  direction: 'outgoing' | 'incoming';
}

interface Room {
  id: string;
  name: string;
  subject: string;
  code: string;
  goal: string;
  ownerName: string;
  isOwner: boolean;
  members: number;
}

interface RoomDetail {
  room: Room;
  members: { studentId: string; displayName: string }[];
  messages: { id: string; displayName: string; body: string; at: string }[];
}

/** Friends and the study circle: invite up to five friends and work together. */
export function StudyCircle(): JSX.Element {
  const { features, subject } = useFeatures();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [open, setOpen] = useState<RoomDetail | null>(null);
  const [invite, setInvite] = useState('');
  const [roomName, setRoomName] = useState('');
  const [goal, setGoal] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const [friendData, roomData] = await Promise.all([
        api<{ friends: Friend[]; max: number }>('/api/friends'),
        api<{ rooms: Room[] }>('/api/circle/rooms'),
      ]);
      setFriends(friendData.friends);
      setRooms(roomData.rooms);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (task: () => Promise<void>): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      await task();
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  const sendInvite = (): Promise<void> =>
    run(async () => {
      const result = await api<{ message: string; friends: Friend[] }>('/api/friends/invite', {
        method: 'POST',
        body: { username: invite },
      });
      setFriends(result.friends);
      setInvite('');
      setNotice(result.message);
    });

  const answer = (friend: Friend, accept: boolean): Promise<void> =>
    run(async () => {
      const result = await api<{ message: string; friends: Friend[] }>(`/api/friends/${friend.id}/respond`, {
        method: 'POST',
        body: { accept },
      });
      setFriends(result.friends);
      setNotice(result.message);
    });

  const remove = (friend: Friend): Promise<void> =>
    run(async () => {
      const result = await api<{ message: string; friends: Friend[] }>(`/api/friends/${friend.id}/remove`, {
        method: 'POST',
      });
      setFriends(result.friends);
      setNotice(result.message);
    });

  const createRoom = (): Promise<void> =>
    run(async () => {
      const result = await api<{ rooms: Room[] }>('/api/circle/rooms', {
        method: 'POST',
        body: { name: roomName, subject, goal },
      });
      setRooms(result.rooms);
      setRoomName('');
      setGoal('');
      setNotice('Room made. Share the code with a friend.');
    });

  const join = (): Promise<void> =>
    run(async () => {
      const result = await api<{ rooms: Room[] }>('/api/circle/join', {
        method: 'POST',
        body: { code: joinCode },
      });
      setRooms(result.rooms);
      setJoinCode('');
      setNotice('You joined the room.');
    });

  const openRoom = (room: Room): Promise<void> =>
    run(async () => {
      setOpen(await api<RoomDetail>(`/api/circle/rooms/${room.id}`));
    });

  const post = (): Promise<void> =>
    run(async () => {
      if (!open) return;
      setOpen(await api<RoomDetail>(`/api/circle/rooms/${open.room.id}/messages`, {
        method: 'POST',
        body: { body: message },
      }));
      setMessage('');
    });

  const leave = (room: Room): Promise<void> =>
    run(async () => {
      const result = await api<{ message: string; rooms: Room[] }>(`/api/circle/rooms/${room.id}/leave`, {
        method: 'POST',
      });
      setRooms(result.rooms);
      setOpen(null);
      setNotice(result.message);
    });

  if (!features) return <Loading what="your study circle" />;

  const accepted = friends.filter((friend) => friend.status === 'accepted');

  return (
    <>
      <h1>Study circle</h1>
      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card
        title="Your friends"
        subtitle={`${accepted.length} of ${features.maxFriends} friends. You can invite up to ${features.maxFriends}.`}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendInvite();
          }}
        >
          <Field label="Friend's name on this app" value={invite} onChange={setInvite} hint="For example: student.two" />
          <Button type="submit" disabled={invite.trim().length === 0}>
            Send invite
          </Button>
        </form>
        <ul className="list">
          {friends.map((friend) => (
            <li key={friend.id}>
              <div className="row">
                <strong>{friend.displayName}</strong>
                <span className="pill">{friend.status}</span>
                {friend.status === 'pending' ? (
                  <span className="muted">
                    {friend.direction === 'outgoing' ? 'invite sent' : 'invite received'}
                  </span>
                ) : null}
                {friend.status === 'pending' && friend.direction === 'incoming' ? (
                  <>
                    <Button onClick={() => void answer(friend, true)}>Accept</Button>
                    <Button tone="quiet" onClick={() => void answer(friend, false)}>
                      Decline
                    </Button>
                  </>
                ) : (
                  <Button tone="quiet" onClick={() => void remove(friend)}>
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ))}
          {friends.length === 0 ? <li className="muted">No friends yet. Invite someone you study with.</li> : null}
        </ul>
      </Card>

      <Card title="Study rooms" subtitle="Study the same subject at the same time, even from different homes.">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void createRoom();
          }}
        >
          <Field label="Room name" value={roomName} onChange={setRoomName} hint={`Subject: ${subject}`} />
          <Field label="What will you do together?" value={goal} onChange={setGoal} />
          <Button type="submit" disabled={roomName.trim().length < 2}>
            Make a room
          </Button>
        </form>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void join();
          }}
        >
          <Field label="Join with a room code" value={joinCode} onChange={setJoinCode} />
          <Button type="submit" tone="quiet" disabled={joinCode.trim().length === 0}>
            Join
          </Button>
        </form>
        <ul className="list">
          {rooms.map((room) => (
            <li key={room.id}>
              <div className="row">
                <strong>{room.name}</strong>
                <span className="pill">{room.subject}</span>
                <span className="muted">
                  {room.members} {room.members === 1 ? 'person' : 'people'} · code {room.code}
                </span>
                <Button tone="quiet" onClick={() => void openRoom(room)}>
                  Open
                </Button>
              </div>
              {room.goal ? <p className="muted">{room.goal}</p> : null}
            </li>
          ))}
          {rooms.length === 0 ? <li className="muted">No rooms yet. Make one and share the code.</li> : null}
        </ul>
      </Card>

      {open ? (
        <Card title={open.room.name} subtitle={`Code ${open.room.code} · ${open.room.goal || 'no goal set'}`}>
          <div className="row">
            {open.members.map((member) => (
              <span key={member.studentId} className="pill">
                {member.displayName}
              </span>
            ))}
          </div>
          <ul className="list">
            {open.messages.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.displayName}</strong>
                <p className="muted">{entry.body}</p>
              </li>
            ))}
            {open.messages.length === 0 ? <li className="muted">Nothing said yet.</li> : null}
          </ul>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void post();
            }}
          >
            <Field label="Say something to the room" value={message} onChange={setMessage} />
            <Button type="submit" disabled={message.trim().length === 0}>
              Send
            </Button>
          </form>
          <div className="row">
            <Button tone="quiet" onClick={() => void openRoom(open.room)}>
              Refresh
            </Button>
            <Button tone="danger" onClick={() => void leave(open.room)}>
              {open.room.isOwner ? 'Close the room' : 'Leave the room'}
            </Button>
          </div>
        </Card>
      ) : null}
    </>
  );
}
