// Catalog and reward rules for the four student areas. The Worker is the only
// place that awards or deducts points; the browser imports the same catalog to
// render prices and copy, so a child never sees a price the server disagrees with.

export type ChillActivityId = 'tile-match' | 'star-catcher' | 'slow-breaths' | 'one-good-thing';

export type ChillActivity = {
  id: ChillActivityId;
  name: string;
  kind: 'game' | 'calm';
  cost: number;
  reward: number;
  blurb: string;
  // Evidence the server requires before it pays a game reward.
  minMoves?: number;
  minScore?: number;
};

export const CHILL_ACTIVITIES: readonly ChillActivity[] = [
  {
    id: 'tile-match',
    name: 'Zen Tile Match',
    kind: 'game',
    cost: 30,
    reward: 10,
    blurb: 'Flip and match calm colour pairs at your own pace.',
    minMoves: 6,
  },
  {
    id: 'star-catcher',
    name: 'Calm Star Catcher',
    kind: 'game',
    cost: 30,
    reward: 10,
    blurb: 'Move the basket and catch slow, gentle stars.',
    minScore: 5,
  },
  {
    id: 'slow-breaths',
    name: 'Three slow breaths',
    kind: 'calm',
    cost: 0,
    reward: 5,
    blurb: 'Breathe in for four, out for four, three times.',
  },
  {
    id: 'one-good-thing',
    name: 'One good thing',
    kind: 'calm',
    cost: 0,
    reward: 5,
    blurb: 'Think of one good thing from today and pick a feeling.',
  },
];

export const CHILL_GAME_DAILY_REWARD_CAP = 3;

export function findChillActivity(id: string): ChillActivity | null {
  return CHILL_ACTIVITIES.find((activity) => activity.id === id) ?? null;
}

export type StoryChapter = {
  id: string;
  chapter: number;
  title: string;
  preview: string;
  cost: number;
  reward: number;
  treatItemId: string;
  paragraphs: string[];
};

// Original stories written for MEDHORA. They never show an academic answer.
export const STORY_CHAPTERS: readonly StoryChapter[] = [
  {
    id: 'chapter-1',
    chapter: 1,
    title: 'Mangoes at sunrise',
    preview: 'Meera and her grandfather open the mango stall before the sky turns blue.',
    cost: 0,
    reward: 15,
    treatItemId: 'story-treat',
    paragraphs: [
      'The sky was still pink when Meera and her grandfather lifted the wooden shutter of the mango stall.',
      'Grandfather stacked the mangoes in neat rows of ten. Meera counted every row twice, because counting is more fun the second time.',
      'Auntie Lim wanted twelve mangoes for a party. Meera filled a basket, then checked the basket again. Twelve mangoes felt heavy and smelled sweet.',
      'By nine in the morning three baskets were empty. The street was noisy, the stall was quieter, and the day had only just begun.',
    ],
  },
  {
    id: 'chapter-2',
    chapter: 2,
    title: 'The long table',
    preview: 'A skipping rope helps Meera measure a table without a ruler.',
    cost: 25,
    reward: 15,
    treatItemId: 'story-treat',
    paragraphs: [
      'The stall needed a longer table, so Grandfather found an old plank behind the shop.',
      'There was no ruler in the drawer. Meera looked at the skipping rope hanging by the door and had an idea.',
      'She laid the rope along the plank, then folded it in half, and in half again. Each fold made a smaller piece that was easier to talk about.',
      'Grandfather smiled. "You measured it with what we had," he said. "That is what clever people do."',
    ],
  },
  {
    id: 'chapter-3',
    chapter: 3,
    title: 'Half a watermelon',
    preview: 'Two friends share a watermelon fairly on a hot afternoon.',
    cost: 25,
    reward: 15,
    treatItemId: 'story-treat',
    paragraphs: [
      'The afternoon was so hot that the air above the road seemed to wobble.',
      'Meera cut a watermelon into two pieces and gave one piece to her friend Wei Ling, who had carried the heavy baskets all morning.',
      'Wei Ling looked at the two pieces for a long moment. One piece was clearly bigger.',
      'So they cut again, and again, until both pieces matched. Sharing fairly took more work than sharing quickly.',
    ],
  },
  {
    id: 'chapter-4',
    chapter: 4,
    title: 'The paper crane stall',
    preview: 'Folding paper cranes teaches Meera about patterns that grow.',
    cost: 25,
    reward: 15,
    treatItemId: 'story-treat',
    paragraphs: [
      'Next to the mangoes, a young man sold paper cranes folded from old newspapers.',
      'Meera watched him fold one crane, then two, then four. Each time he started, he finished with twice as many as before.',
      'She tried to guess how many cranes he would have after the next round. Guessing was a game, and the game made the folding go faster.',
      'By evening the stall was full of paper birds. Meera walked home carrying one, light as a leaf in her pocket.',
    ],
  },
  {
    id: 'chapter-5',
    chapter: 5,
    title: 'The last bus home',
    preview: 'The stall closes and the family counts the day together.',
    cost: 25,
    reward: 15,
    treatItemId: 'story-treat',
    paragraphs: [
      'When the street lights came on, Grandfather closed the shutter and counted the day\'s takings into a small tin.',
      'Meera wrote the number on the back of a paper bag. Tomorrow she would write a new number beside it, and the day after that too.',
      'The last bus home was almost empty. Meera watched the shop lights slide past the window and thought about the table, the rope and the paper cranes.',
      'At home she put her crane on the shelf. Some days are made of numbers, and some days are made of stories about numbers.',
    ],
  },
];

export function findStoryChapter(id: string): StoryChapter | null {
  return STORY_CHAPTERS.find((chapter) => chapter.id === id) ?? null;
}

export type PetId = 'lumie' | 'pip' | 'nimbus';

export type PetDefinition = {
  id: PetId;
  name: string;
  species: string;
  price: number;
  blurb: string;
};

export const PETS: readonly PetDefinition[] = [
  { id: 'lumie', name: 'Lumie the fox', species: 'fox', price: 0, blurb: 'A soft lavender fox who loves quiet afternoons.' },
  { id: 'pip', name: 'Pip the otter', species: 'otter', price: 150, blurb: 'A cheerful otter who keeps every pebble you find.' },
  { id: 'nimbus', name: 'Nimbus the cloud cat', species: 'cat', price: 250, blurb: 'A dreamy cat who naps on warm windowsills.' },
];

export function findPet(id: string): PetDefinition | null {
  return PETS.find((pet) => pet.id === id) ?? null;
}

export type PetItemKind = 'snack' | 'comfort' | 'cosmetic';

export type PetItem = {
  id: string;
  name: string;
  kind: PetItemKind;
  price: number;
  happiness: number;
  blurb: string;
};

export const PET_ITEMS: readonly PetItem[] = [
  { id: 'story-treat', name: 'Story treat', kind: 'snack', price: 0, happiness: 15, blurb: 'A little snack you earn by finishing a story chapter.' },
  { id: 'berry-snack', name: 'Warm berry snack', kind: 'snack', price: 40, happiness: 20, blurb: 'Warm berries in a paper cup. Lumie\'s favourite.' },
  { id: 'cozy-cushion', name: 'Cozy cushion', kind: 'comfort', price: 80, happiness: 15, blurb: 'A soft cushion that keeps your pet comfortable.' },
  { id: 'violet-scarf', name: 'Violet scarf', kind: 'cosmetic', price: 120, happiness: 5, blurb: 'A smart scarf your pet can wear every day.' },
];

export function findPetItem(id: string): PetItem | null {
  return PET_ITEMS.find((item) => item.id === id) ?? null;
}

export const PET_CARE_REWARD = 5;
export const PET_MOOD_DECAY_PER_HOUR = 2;

export type CareActionId = 'feed' | 'play' | 'rest' | 'groom';

export const CARE_ACTIONS: readonly { id: CareActionId; name: string; blurb: string; happiness: number; needsItem: PetItemKind | null }[] = [
  { id: 'feed', name: 'Give a snack', blurb: 'Use a snack from your bag.', happiness: 0, needsItem: 'snack' },
  { id: 'play', name: 'Play together', blurb: 'A short game in the garden.', happiness: 10, needsItem: null },
  { id: 'rest', name: 'Tuck in for a nap', blurb: 'A quiet rest with the cushion.', happiness: 8, needsItem: null },
  { id: 'groom', name: 'Brush the fur', blurb: 'Gentle brushing and a kind word.', happiness: 6, needsItem: null },
];

export type CheerMessage = { id: string; text: string };

export const CHEER_MESSAGES: readonly CheerMessage[] = [
  { id: 'keep-going', text: 'Keep going!' },
  { id: 'nice-work', text: 'Nice work today.' },
  { id: 'study-buddy', text: 'I am studying too.' },
  { id: 'well-done', text: 'Well done on your focus time.' },
];

export function findCheerMessage(id: string): CheerMessage | null {
  return CHEER_MESSAGES.find((message) => message.id === id) ?? null;
}

export const STUDY_WEEKLY_GOAL_MINUTES = 60;
export const STUDY_SESSION_REWARD = 10;

export type StudyTopicOption = { id: string; name: string };

export const STUDY_TOPICS: readonly StudyTopicOption[] = [
  { id: 'fractions', name: 'Fractions' },
  { id: 'time', name: 'Time and clocks' },
  { id: 'money', name: 'Money and change' },
  { id: 'shapes', name: 'Shapes and angles' },
  { id: 'tables', name: 'Times tables' },
  { id: 'reading', name: 'Reading quietly' },
];

export function findStudyTopic(id: string): StudyTopicOption | null {
  return STUDY_TOPICS.find((topic) => topic.id === id) ?? null;
}

// Practice points stay exactly as the live app already pays them.
export const PRACTICE_POINTS_CORRECT = 10;
export const PRACTICE_POINTS_INCORRECT = 4;

export function practicePointsFor(outcome: string): number {
  if (outcome === 'correct') return PRACTICE_POINTS_CORRECT;
  if (outcome === 'incorrect') return PRACTICE_POINTS_INCORRECT;
  return 0;
}

export const POINTS_SOURCES = ['practice', 'chill', 'stories', 'pets', 'study'] as const;
export type PointsSource = (typeof POINTS_SOURCES)[number];
