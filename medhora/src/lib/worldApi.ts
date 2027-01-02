import type { User } from 'firebase/auth';
import { API_BASE } from './api';
import type {
  CareActionId, ChillActivity, PetDefinition, PetItem, StoryChapter, StudyTopicOption, CheerMessage,
} from '../../shared/world';

export type WalletSummary = { balance: number; lifetimeEarned: number; lifetimeSpent: number };

/** Props every student-area screen receives from the app shell. */
export type WorldProps = {
  user: User;
  wallet: WalletSummary | null;
  onWalletChange: (wallet: WalletSummary) => void;
  onToast: (message: string) => void;
  onNavigate: (view: string) => void;
};
export type LedgerEntry = {
  id: string;
  direction: 'earn' | 'spend';
  amount: number;
  source: 'practice' | 'chill' | 'stories' | 'pets' | 'study';
  description: string;
  createdAt: string;
};
export type WalletPayload = WalletSummary & { history: LedgerEntry[] };

export type ChillSession = {
  id: string; activityId: string; status: string; moves: number; score: number;
  startedAt: string; completedAt: string | null;
};

export type ChillPayload = {
  activities: ChillActivity[];
  day: string;
  dailyRewardCap: number;
  rewardedToday: number;
  calmCompletedToday: string[];
  sessions: ChillSession[];
  wallet: WalletSummary;
};

export type StoryChapterState = StoryChapter & {
  unlocked: boolean;
  furthestParagraph: number;
  completed: boolean;
  completedAt: string | null;
};

export type StoriesPayload = {
  chapters: StoryChapterState[];
  wallet: WalletSummary;
  completedCount: number;
  totalChapters: number;
};

export type OwnedPet = {
  petId: string; name: string; happiness: number; mood: string;
  lastCaredAt: string | null; adoptedAt: string; active: boolean;
};

export type PetPayload = {
  catalog: PetDefinition[];
  items: PetItem[];
  careActions: { id: CareActionId; name: string; blurb: string; happiness: number; needsItem: string | null }[];
  pets: OwnedPet[];
  activePet: OwnedPet | null;
  inventory: { itemId: string; quantity: number; equipped: boolean }[];
  careToday: number;
  careLimit: number;
  recentCare: { id: string; petId: string; action: string; itemId: string | null; happinessAfter: number; createdAt: string }[];
  wallet: WalletSummary;
};

export type StudyPayload = {
  circles: { id: string; name: string; join_code: string; created_at: string }[];
  circle: { id: string; name: string; join_code: string; created_at: string } | null;
  group: { memberCount: number; minutes: number; targetMinutes: number; cheersToday: number; cheers: { messageId: string; count: number }[] } | null;
  weekStart: string;
  own: { minutes: number; sessions: number; targetMinutes: number };
  sessions: { id: string; topic: string; goalMinutes: number; status: string; minutes: number; startedAt: string; completedAt: string | null }[];
  sessionsToday: number;
  sessionLimit: number;
  topics: StudyTopicOption[];
  messages: CheerMessage[];
  cheeredToday: boolean;
  wallet: WalletSummary;
};

export type StreakBoardRow = {
  rank: number;
  displayName: string;
  streakDays: number;
  isYou: boolean;
};

export type StreakBoardPayload = {
  you: { optedIn: boolean; displayName: string | null; streakDays: number; rank: number | null; onBoard: boolean };
  rows: StreakBoardRow[];
  participants: number;
  windowDays: number;
};

export class WorldRequestError extends Error {
  readonly status: number;
  readonly body: Record<string, unknown>;

  constructor(message: string, status: number, body: Record<string, unknown>) {
    super(message);
    this.name = 'WorldRequestError';
    this.status = status;
    this.body = body;
  }
}

async function worldRequest<T>(user: User, path: string, init: RequestInit = {}): Promise<T> {
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    throw new WorldRequestError(
      typeof data.error === 'string' ? data.error : `Request failed (${response.status}).`,
      response.status,
      data,
    );
  }
  return data as T;
}

export function fetchWallet(user: User) {
  return worldRequest<WalletPayload>(user, '/api/world/wallet');
}

export function fetchStreakBoard(user: User) {
  return worldRequest<StreakBoardPayload>(user, '/api/world/leaderboard');
}

export function fetchChill(user: User) {
  return worldRequest<ChillPayload>(user, '/api/world/chill');
}

export function startChillGame(user: User, activityId: string, requestId: string) {
  return worldRequest<{ session: { id: string; status: string }; balance: number; charged: number; duplicate: boolean }>(
    user, '/api/world/chill/sessions', { method: 'POST', body: JSON.stringify({ activityId, requestId }) },
  );
}

export function completeChillGame(user: User, sessionId: string, moves: number, score: number) {
  return worldRequest<{ awarded: number; balance: number; message: string; capped: boolean }>(
    user, `/api/world/chill/sessions/${sessionId}/complete`, {
      method: 'POST', body: JSON.stringify({ moves, score }),
    },
  );
}

export function completeCalmActivity(user: User, activityId: string) {
  return worldRequest<{ awarded: number; balance: number; alreadyToday: boolean; message: string }>(
    user, `/api/world/chill/calm/${activityId}/complete`, { method: 'POST', body: JSON.stringify({}) },
  );
}

export function fetchStories(user: User) {
  return worldRequest<StoriesPayload>(user, '/api/world/stories');
}

export function unlockChapter(user: User, storyId: string) {
  return worldRequest<{ unlocked: boolean; charged: number; balance: number }>(
    user, `/api/world/stories/${storyId}/unlock`, { method: 'POST', body: JSON.stringify({}) },
  );
}

export function saveReadingPosition(user: User, storyId: string, position: number) {
  return worldRequest<{ furthestParagraph: number }>(
    user, `/api/world/stories/${storyId}/progress`, { method: 'POST', body: JSON.stringify({ position }) },
  );
}

export function completeChapter(user: User, storyId: string) {
  return worldRequest<{
    awarded: number; keeperBonus: number; treatItemId: string; balance: number; message: string; duplicate: boolean;
  }>(user, `/api/world/stories/${storyId}/complete`, { method: 'POST', body: JSON.stringify({}) });
}

export function fetchPets(user: User) {
  return worldRequest<PetPayload>(user, '/api/world/pets');
}

export function adoptPet(user: User, petId: string) {
  return worldRequest<{ adopted: boolean; charged: number; balance: number }>(
    user, '/api/world/pets/adopt', { method: 'POST', body: JSON.stringify({ petId }) },
  );
}

export function setActivePet(user: User, petId: string) {
  return worldRequest<{ petId: string; active: boolean }>(
    user, '/api/world/pets/active', { method: 'POST', body: JSON.stringify({ petId }) },
  );
}

export function purchasePetItem(user: User, itemId: string, requestId: string) {
  return worldRequest<{ itemId: string; balance: number; charged: number; duplicate: boolean }>(
    user, '/api/world/pets/shop/purchase', { method: 'POST', body: JSON.stringify({ itemId, requestId }) },
  );
}

export function careForPet(user: User, petId: string, action: CareActionId) {
  return worldRequest<{ happiness: number; mood: string; awarded: number; balance: number; message: string; usedItem: string | null }>(
    user, '/api/world/pets/care', { method: 'POST', body: JSON.stringify({ petId, action }) },
  );
}

export function equipPetItem(user: User, itemId: string) {
  return worldRequest<{ itemId: string; equipped: boolean }>(
    user, '/api/world/pets/equip', { method: 'POST', body: JSON.stringify({ itemId }) },
  );
}

export function fetchStudyCircle(user: User) {
  return worldRequest<StudyPayload>(user, '/api/world/study-circle');
}

export function joinStudyCircle(user: User, code: string) {
  return worldRequest<{ circle: { id: string; name: string }; joined: boolean }>(
    user, '/api/world/study-circle/join', { method: 'POST', body: JSON.stringify({ code }) },
  );
}

export function leaveStudyCircle(user: User) {
  return worldRequest<{ left: boolean }>(user, '/api/world/study-circle/leave', { method: 'POST', body: JSON.stringify({}) });
}

export function startStudySession(user: User, topicId: string, goalMinutes: number) {
  return worldRequest<{ session: { id: string; topic: string; goalMinutes: number; status: string } }>(
    user, '/api/world/study-circle/sessions', { method: 'POST', body: JSON.stringify({ topicId, goalMinutes }) },
  );
}

export function completeStudySession(user: User, sessionId: string) {
  return worldRequest<{ awarded: number; balance: number; message: string }>(
    user, `/api/world/study-circle/sessions/${sessionId}/complete`, { method: 'POST', body: JSON.stringify({}) },
  );
}

export function sendCircleCheer(user: User, messageId: string) {
  return worldRequest<{ sent: boolean; message: string }>(
    user, '/api/world/study-circle/cheer', { method: 'POST', body: JSON.stringify({ messageId }) },
  );
}

export function newRequestId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function friendlyError(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Something went wrong. Please try again.';
}
