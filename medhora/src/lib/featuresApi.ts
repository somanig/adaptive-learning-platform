import type { User } from 'firebase/auth';
import { medhoraRequest } from './api';

export type PracticeMethodInfo = { method: string; label: string; blurb: string };

export type LessonVideo = {
  id: string;
  level: number;
  objectiveCode: string | null;
  title: string;
  provider: string;
  url: string;
  minutes: number;
  blurb: string;
};

export type WorkedExample = {
  id: string;
  level: number;
  objectiveCode: string | null;
  title: string;
  prompt: string;
  steps: string[];
};

export type Materials = {
  level: number;
  pathway: string | null;
  methods: PracticeMethodInfo[];
  lessons: LessonVideo[];
  examples: WorkedExample[];
};

export type StorySummary = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  readAt: string | null;
};

export type Story = { id: string; title: string; summary: string; body: string; minutes: number };

export type Pet = {
  id: string;
  name: string;
  emoji: string;
  price: number;
  blurb: string;
  owned: boolean;
};

export type RewardState = { coins: number; calmMinutesThisWeek: number; pets: Pet[] };

export type UpdateItem = {
  id: string;
  title: string;
  body: string;
  audience: string;
  kind: 'update' | 'upcoming';
  startsAt: string;
  endsAt: string | null;
};

export type UpdateFeed = { canPost: boolean; updates: UpdateItem[] };

export type Donation = {
  id: string;
  amountCents: number;
  currency: string;
  note: string | null;
  status: 'pledged' | 'verified';
  reference: string;
  createdAt?: string;
  verifiedAt?: string | null;
};

export type DonationFeed = { canVerify: boolean; donations: Donation[] };

export type Access = {
  isAdmin: boolean;
  persona: 'student' | 'parent' | 'teacher' | null;
  canSwitchPersona: boolean;
  canPractise: boolean;
  consent: boolean;
  email: string | null;
  coins: number;
};

export type StudyFriend = { id: string; uid: string; name: string };
export type StudyRoom = {
  id: string;
  code: string;
  name: string;
  topic: string | null;
  owner: boolean;
  members: number;
};
export type StudyOverview = {
  code: string;
  maxFriends: number;
  friends: StudyFriend[];
  incoming: StudyFriend[];
  outgoing: StudyFriend[];
  rooms: StudyRoom[];
};

export type RoomMessage = {
  id: string;
  uid: string;
  name: string;
  body: string;
  createdAt: string;
  mine: boolean;
};

export type RoomDetail = {
  room: { id: string; code: string; name: string; topic: string | null; members: number };
  messages: RoomMessage[];
};

export type TeacherLearner = {
  uid: string;
  name: string;
  level: number | null;
  attempts: number;
  correct: number;
  accuracy: number | null;
  lastActive: string | null;
};

export type TutorAnswer = { answer: string; matched: boolean; topic: string | null; topics: string[] };

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
});

export const featuresApi = {
  access: (user: User) => medhoraRequest<Access>(user, '/api/me/access'),
  switchPersona: (user: User, persona: string) =>
    medhoraRequest<{ persona: string }>(user, '/api/me/persona', json({ persona })),
  materials: (user: User) => medhoraRequest<Materials>(user, '/api/learning/materials'),
  stories: (user: User) => medhoraRequest<{ stories: StorySummary[] }>(user, '/api/stories'),
  readStory: (user: User, id: string) =>
    medhoraRequest<{ story: Story }>(user, `/api/stories/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  completeCalm: (user: User, seconds: number) =>
    medhoraRequest<{ coins: number; coinsEarned: number; calmMinutesThisWeek: number }>(
      user,
      '/api/calm/complete',
      json({ seconds }),
    ),
  rewards: (user: User) => medhoraRequest<RewardState>(user, '/api/rewards'),
  buyPet: (user: User, id: string) =>
    medhoraRequest<{ owned: boolean; coins: number }>(
      user,
      `/api/rewards/pets/${encodeURIComponent(id)}/buy`,
      { method: 'POST' },
    ),
  updates: (user: User) => medhoraRequest<UpdateFeed>(user, '/api/updates'),
  postUpdate: (user: User, input: { title: string; body: string; audience: string; kind: 'update' | 'upcoming' }) =>
    medhoraRequest<{ posted: boolean; id: string }>(user, '/api/updates', json(input)),
  donations: (user: User) => medhoraRequest<DonationFeed>(user, '/api/donations'),
  pledgeDonation: (user: User, input: { amountCents: number; note?: string }) =>
    medhoraRequest<{ donation: Donation }>(user, '/api/donations', json(input)),
  verifyDonation: (user: User, id: string) =>
    medhoraRequest<{ verified: boolean; alreadyVerified: boolean }>(
      user,
      `/api/donations/${encodeURIComponent(id)}/verify`,
      { method: 'POST' },
    ),
  askTutor: (user: User, question: string) =>
    medhoraRequest<TutorAnswer>(user, '/api/tutor/ask', json({ question })),
  study: (user: User) => medhoraRequest<StudyOverview>(user, '/api/study'),
  inviteFriend: (user: User, code: string) =>
    medhoraRequest<{ invited: boolean; name: string }>(user, '/api/study/friends', json({ code })),
  respondInvite: (user: User, id: string, accept: boolean) =>
    medhoraRequest<{ accepted: boolean }>(user, '/api/study/friends/respond', json({ id, accept })),
  removeFriend: (user: User, id: string) =>
    medhoraRequest<{ removed: boolean }>(user, '/api/study/friends/remove', json({ id })),
  createRoom: (user: User, input: { name: string; topic?: string }) =>
    medhoraRequest<{ room: StudyRoom }>(user, '/api/study/rooms', json(input)),
  joinRoom: (user: User, code: string) =>
    medhoraRequest<{ joined: boolean; roomId: string; name: string }>(user, '/api/study/rooms/join', json({ code })),
  room: (user: User, id: string) =>
    medhoraRequest<RoomDetail>(user, `/api/study/rooms/${encodeURIComponent(id)}`),
  sendRoomMessage: (user: User, id: string, body: string) =>
    medhoraRequest<RoomDetail>(user, `/api/study/rooms/${encodeURIComponent(id)}`, json({ body })),
  teacherOverview: (user: User) =>
    medhoraRequest<{ learners: TeacherLearner[] }>(user, '/api/teacher/overview'),
};
