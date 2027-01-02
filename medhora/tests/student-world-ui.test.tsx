import { beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { User } from 'firebase/auth';
import StudentAppShell from '../src/components/StudentAppShell';
import { CHILL_ACTIVITIES, PETS, PET_ITEMS, STORY_CHAPTERS, STUDY_TOPICS, CHEER_MESSAGES } from '../shared/world';

const user = {
  uid: 'synthetic-student-1',
  email: 'synthetic-student',
  getIdToken: vi.fn().mockResolvedValue('synthetic-token'),
} as unknown as User;

const profile = {
  persona: 'student' as const,
  fullName: 'Synthetic Learner',
  age: 10,
  primaryLevel: 4,
  mathsPathway: null,
  practiseAsStudent: false,
};

type Call = { url: string; method: string; body: Record<string, unknown> };

function json(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

/**
 * A small stateful stand-in for the Worker's world routes. It keeps the same
 * wallet number across calls so the tests check that the screen reads the
 * balance the server returned, not a local guess.
 */
function fakeServer(startingBalance = 100) {
  const state = {
    balance: startingBalance,
    calls: [] as Call[],
    ownedPets: [] as string[],
    inventory: [] as { itemId: string; quantity: number; equipped: boolean }[],
    furthest: 0,
    completed: new Set<string>(),
    unlocked: new Set<string>(['chapter-1']),
    circle: null as null | { id: string; name: string; join_code: string; created_at: string },
    sessions: [] as { id: string; topic: string; goalMinutes: number; status: string; minutes: number; startedAt: string; completedAt: string | null }[],
  };
  const wallet = () => ({ balance: state.balance, lifetimeEarned: 120, lifetimeSpent: 20 });

  function stories() {
    return {
      chapters: STORY_CHAPTERS.map((chapter) => ({
        ...chapter,
        unlocked: chapter.cost === 0 || state.unlocked.has(chapter.id),
        furthestParagraph: state.furthest,
        completed: state.completed.has(chapter.id),
        completedAt: null,
      })),
      wallet: wallet(),
      completedCount: state.completed.size,
      totalChapters: STORY_CHAPTERS.length,
    };
  }

  function pets() {
    const owned = state.ownedPets.map((petId, index) => ({
      petId,
      name: PETS.find((pet) => pet.id === petId)?.name ?? petId,
      happiness: 70,
      mood: 'Happy',
      lastCaredAt: null,
      adoptedAt: '2027-01-01 09:00:00',
      active: index === 0,
    }));
    return {
      catalog: PETS,
      items: PET_ITEMS,
      careActions: [
        { id: 'feed', name: 'Give a snack', blurb: 'Use a snack from your bag.', happiness: 0, needsItem: 'snack' },
        { id: 'play', name: 'Play together', blurb: 'A short game in the garden.', happiness: 10, needsItem: null },
      ],
      pets: owned,
      activePet: owned[0] ?? null,
      inventory: state.inventory,
      careToday: 0,
      careLimit: 8,
      recentCare: [],
      wallet: wallet(),
    };
  }

  function study() {
    return {
      circles: state.circle ? [state.circle] : [],
      circle: state.circle,
      group: state.circle ? { memberCount: 3, minutes: 40, targetMinutes: 180, cheersToday: 1, cheers: [] } : null,
      weekStart: '2026-12-28',
      own: { minutes: 20, sessions: 2, targetMinutes: 60 },
      sessions: state.sessions,
      sessionsToday: state.sessions.length,
      sessionLimit: 6,
      topics: STUDY_TOPICS,
      messages: CHEER_MESSAGES,
      cheeredToday: false,
      wallet: wallet(),
    };
  }

  const handler = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};
    state.calls.push({ url, method, body });

    if (url.endsWith('/api/world/wallet')) {
      return json({ ...wallet(), history: [{ id: 'l1', direction: 'earn', amount: 10, source: 'practice', description: 'Practice answer', createdAt: '2027-01-01 09:00:00' }] });
    }
    if (url.endsWith('/api/world/chill')) {
      return json({
        activities: CHILL_ACTIVITIES, day: '2027-01-02', dailyRewardCap: 3, rewardedToday: 0,
        calmCompletedToday: [], sessions: [], wallet: wallet(),
      });
    }
    if (url.includes('/api/world/chill/calm/')) {
      state.balance += 5;
      return json({ awarded: 5, balance: state.balance, alreadyToday: false, message: 'Nice and calm. 5 points added.' });
    }
    if (url.endsWith('/api/world/chill/sessions')) {
      if (state.balance < 30) return json({ error: 'Not enough points.', code: 'INSUFFICIENT_POINTS', balance: state.balance }, 402);
      state.balance -= 30;
      return json({ session: { id: 'session-1', status: 'active' }, charged: 30, balance: state.balance, duplicate: false });
    }
    if (url.includes('/api/world/chill/sessions/session-1/complete')) {
      state.balance += 10;
      return json({ awarded: 10, balance: state.balance, capped: false, message: 'Calm reward: 10 points.' });
    }
    if (url.endsWith('/api/world/stories')) return json(stories());
    if (url.includes('/api/world/stories/') && url.endsWith('/unlock')) {
      const id = url.split('/stories/')[1]!.replace('/unlock', '');
      state.unlocked.add(id);
      state.balance -= 25;
      return json({ unlocked: true, charged: 25, balance: state.balance });
    }
    if (url.includes('/api/world/stories/') && url.endsWith('/progress')) {
      state.furthest = Number(body.position ?? 0);
      return json({ furthestParagraph: state.furthest });
    }
    if (url.includes('/api/world/stories/') && url.endsWith('/complete')) {
      const id = url.split('/stories/')[1]!.replace('/complete', '');
      state.completed.add(id);
      state.balance += 15;
      return json({ awarded: 15, keeperBonus: 0, treatItemId: 'story-treat', balance: state.balance, duplicate: false, message: 'Chapter finished.' });
    }
    if (url.endsWith('/api/world/pets')) return json(pets());
    if (url.endsWith('/api/world/pets/adopt')) {
      state.ownedPets.push(String(body.petId));
      return json({ adopted: true, charged: 0, balance: state.balance });
    }
    if (url.endsWith('/api/world/pets/shop/purchase')) {
      const price = PET_ITEMS.find((item) => item.id === String(body.itemId))?.price ?? 0;
      state.balance -= price;
      const existing = state.inventory.find((item) => item.itemId === String(body.itemId));
      if (existing) existing.quantity += 1;
      else state.inventory.push({ itemId: String(body.itemId), quantity: 1, equipped: false });
      return json({ itemId: String(body.itemId), balance: state.balance, charged: price, duplicate: false });
    }
    if (url.endsWith('/api/world/pets/equip')) {
      const worn = state.inventory.find((item) => item.itemId === String(body.itemId));
      if (worn) worn.equipped = true;
      return json({ itemId: String(body.itemId), equipped: true });
    }
    if (url.endsWith('/api/world/pets/care')) {
      state.balance += 5;
      return json({ happiness: 90, mood: 'Very happy', awarded: 5, balance: state.balance, message: 'Lumie is happier.', usedItem: null });
    }
    if (url.endsWith('/api/world/study-circle')) return json(study());
    if (url.endsWith('/api/world/study-circle/sessions')) {
      const session = {
        id: 'study-1', topic: String(body.topicId), goalMinutes: Number(body.goalMinutes),
        status: 'active', minutes: 0, startedAt: '2027-01-02 09:00:00', completedAt: null,
      };
      state.sessions.unshift(session);
      return json({ session: { id: 'study-1', topic: 'Fractions', goalMinutes: Number(body.goalMinutes), status: 'active' } });
    }
    if (url.endsWith('/api/world/study-circle/join')) {
      state.circle = { id: 'circle-1', name: 'Synthetic P4 Focus', join_code: String(body.code), created_at: '2027-01-01 09:00:00' };
      return json({ circle: { id: 'circle-1', name: 'Synthetic P4 Focus' }, joined: true });
    }
    if (url.endsWith('/api/world/study-circle/cheer')) {
      return json({ sent: true, message: 'Cheer sent: Keep going!' });
    }
    return json({});
  });

  return { handler, state };
}

const emptySummary = {
  attempts: 0, correct: 0, incorrect: 0, topicsPractised: 0,
  activityDaysLast7: 0, activityDatesLast7: [], lastActive: null,
  points: 0, streakDays: 0, recentAttempts: [], accuracyByTopic: [],
};

function renderShell() {
  return render(
    <StudentAppShell
      user={user}
      profile={profile}
      topicRows={[]}
      curriculumId=""
      onTopicChange={vi.fn()}
      summary={emptySummary}
      summaryLoading={false}
      summaryError=""
      onEditProfile={vi.fn()}
      onSignOut={vi.fn()}
      practiceContent={<div>Practice child</div>}
    />,
  );
}

async function openArea(name: string) {
  const navigation = await screen.findByRole('complementary', { name: 'Main navigation' });
  fireEvent.click(within(navigation).getByRole('button', { name }));
}

/**
 * jsdom has no layout, so axe cannot measure rendered colour here. The colour
 * pairs are checked from the stylesheets in tests/accessibility.test.tsx.
 */
async function expectNoViolations(area: string) {
  const results = await axe.run(document.body, {
    resultTypes: ['violations'],
    rules: { 'color-contrast': { enabled: false } },
  });
  expect(results.violations.map((violation) => `${area}: ${violation.id}`)).toEqual([]);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('student areas read and write the one wallet', () => {
  it('shows the server wallet balance in the top bar', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    expect(await screen.findByRole('button', { name: /100 pts/i })).toBeInTheDocument();
  });

  it('awards a calm activity and updates the balance everywhere', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Chill corner');
    expect(await screen.findByRole('heading', { name: 'Chill corner' })).toBeInTheDocument();
    fireEvent.click((await screen.findAllByRole('button', { name: /do it now · \+5 pts/i }))[0]!);
    expect(await screen.findByText(/nice and calm\. 5 points added/i)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /105 pts/i })).toBeInTheDocument();
    const post = server.state.calls.find((call) => call.url.endsWith('/api/world/chill/calm/slow-breaths/complete'));
    expect(post?.method).toBe('POST');
  });

  it('plays a calm game: the session costs points and the reward is shown', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Chill corner');
    // The second game card is Calm Star Catcher.
    fireEvent.click((await screen.findAllByRole('button', { name: /play · 30 pts/i }))[1]!);
    expect(await screen.findByRole('button', { name: /70 pts/i })).toBeInTheDocument();
    for (let index = 1; index <= 12; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: `Catch star ${index}` }));
    }
    expect(await screen.findByText(/calm reward: 10 points/i)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /80 pts/i })).toBeInTheDocument();
  });

  it('refuses a game the learner cannot afford and says how many points are needed', async () => {
    const server = fakeServer(10);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Chill corner');
    const unaffordable = await screen.findAllByRole('button', { name: /need 20 more pts/i });
    expect(unaffordable).toHaveLength(2);
    unaffordable.forEach((button) => expect(button).toBeDisabled());
  });

  it('unlocks, reads and finishes a story chapter, then adds points', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Stories');
    expect(await screen.findByRole('heading', { name: 'Stories' })).toBeInTheDocument();

    fireEvent.click((await screen.findAllByRole('button', { name: /unlock chapter · 25 pts/i }))[0]!);
    expect(await screen.findByRole('button', { name: /75 pts/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /read chapter|continue chapter/i })[1]!);
    const reader = await screen.findByRole('dialog');
    expect(reader).toBeInTheDocument();
    for (let step = 0; step < 3; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Next part' }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Finish chapter' }));
    expect((await screen.findAllByText(/chapter finished/i)).length).toBeGreaterThan(0);
    expect(await screen.findByRole('button', { name: /90 pts/i })).toBeInTheDocument();
  });

  it('shows a reward note on a chapter nobody has opened, not a saved position', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Stories');

    const card = (await screen.findByRole('heading', { name: 'Mangoes at sunrise' })).closest('article')!;
    expect(card).toHaveTextContent('4 short parts · +15 points when finished');
    expect(card).not.toHaveTextContent(/saved at part/i);
    expect(within(card).getByRole('button', { name: 'Read chapter' })).toBeInTheDocument();
  });

  it('buys a wearable from the wallet and puts it on the pet', async () => {
    const server = fakeServer(200);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Pet shop');
    fireEvent.click(await screen.findByRole('button', { name: /adopt for free/i }));
    expect(await screen.findByRole('heading', { name: /lumie the fox/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '◉ 200 pts' })).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: '120 pts' }));
    await waitFor(() => expect(server.state.balance).toBe(80));
    expect(await screen.findByRole('button', { name: '◉ 80 pts' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '120 pts' })).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /wear it/i }));
    expect(await screen.findByText(/equipped ✓/i)).toBeInTheDocument();
    expect(server.state.inventory.find((item) => item.itemId === 'violet-scarf')?.equipped).toBe(true);
  });

  it('adopts a pet, buys a snack and cares for the pet', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Pet shop');
    fireEvent.click(await screen.findByRole('button', { name: /adopt for free/i }));
    expect(await screen.findByRole('heading', { name: /lumie the fox/i })).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /40 pts/i }));
    expect(await screen.findByRole('button', { name: /60 pts/i })).toBeInTheDocument();
    expect(await screen.findByText(/1 in your bag/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /play together/i }));
    expect(await screen.findByText(/lumie is happier/i)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /65 pts/i })).toBeInTheDocument();
  });

  it('reveals tiles in the memory game and counts a move', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Chill corner');
    fireEvent.click((await screen.findAllByRole('button', { name: /play · 30 pts/i }))[0]!);
    const tiles = await screen.findAllByRole('button', { name: /tile \d+, face down/i });
    expect(tiles).toHaveLength(12);
    fireEvent.click(tiles[0]!);
    expect(tiles[0]!).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(tiles[1]!);
    expect(await screen.findByText(/of 6 pairs found · 1 moves/i)).toBeInTheDocument();
  });

  it('resumes a focus block that is still open and allows finishing after the goal', async () => {
    const server = fakeServer(100);
    const started = new Date(Date.now() - 12 * 60000).toISOString().slice(0, 19).replace('T', ' ');
    server.state.sessions.push({
      id: 'study-open', topic: 'Fractions', goalMinutes: 10, status: 'active',
      minutes: 0, startedAt: started, completedAt: null,
    });
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Study circle');
    fireEvent.click(await screen.findByRole('button', { name: /resume fractions block/i }));
    expect(await screen.findByRole('button', { name: /finish focus block/i })).toBeEnabled();
  });

  it('starts a focus block and keeps finish disabled until the time is up', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Study circle');
    fireEvent.click(await screen.findByRole('button', { name: /start focus block/i }));
    const finish = await screen.findByRole('button', { name: /finish in \d+ min/i });
    expect(finish).toBeDisabled();
    expect(server.state.calls.some((call) => call.url.endsWith('/api/world/study-circle/sessions'))).toBe(true);
  });

  it('joins a class study circle with a code and shows the shared goal', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Study circle');
    const input = await screen.findByLabelText(/join code from your teacher/i);
    fireEvent.change(input, { target: { value: 'abc123' } });
    fireEvent.click(screen.getByRole('button', { name: /join study circle/i }));
    expect(await screen.findByRole('heading', { name: 'Synthetic P4 Focus' })).toBeInTheDocument();
    expect(await screen.findByText(/our circle studied 40 of 180 minutes/i)).toBeInTheDocument();
  });

  it('shows an honest error state when the area cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: 'Database not configured.' }, 500)));
    renderShell();
    await openArea('Stories');
    expect(await screen.findByRole('alert')).toHaveTextContent(/database not configured/i);
    await waitFor(() => expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument());
  });
});

  it('opens a story chapter as a keyboard dialog and closes it with Escape', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    await openArea('Stories');
    expect(await screen.findByRole('heading', { name: 'Stories' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /read chapter|continue chapter/i })[0]!);
    const reader = await screen.findByRole('dialog');
    expect(reader.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

describe('the student areas hold up to an automated accessibility scan', () => {
  it('reports no violations in chill corner, stories, the pet shop, the study circle or my class', async () => {
    const server = fakeServer(100);
    vi.stubGlobal('fetch', server.handler);
    renderShell();
    for (const area of ['Chill corner', 'Stories', 'Pet shop', 'Study circle', 'My class', 'Levels & topics']) {
      await openArea(area);
      await expectNoViolations(area);
    }
  });
});
