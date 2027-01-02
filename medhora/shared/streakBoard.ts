/**
 * The streak board rules, shared by the Worker, the parent screen and the
 * student screen, so one place decides what a name may look like and how a
 * streak turns into a rank.
 *
 * Only a display name and a number of days ever leaves this module. There is no
 * ability score, no points balance, no accuracy and no learner id in a board
 * row, because the roadmap allows ranking by streak only.
 */

export const BOARD_SIZE = 20;
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 20;
export const DIGIT_RUN_LIMIT = 5;

export type BoardCandidate = {
  learnerId: string;
  displayName: string;
  streakDays: number;
};

export type BoardRow = {
  rank: number;
  displayName: string;
  streakDays: number;
  isYou: boolean;
};

export function normalizeDisplayName(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
}

/** A plain reason the name cannot go on the board, or null when it can. */
export function displayNameProblem(raw: unknown): string | null {
  const name = normalizeDisplayName(raw);
  if (name.length < DISPLAY_NAME_MIN) return 'A display name needs at least 2 letters.';
  if (name.length > DISPLAY_NAME_MAX) return `A display name can be up to ${DISPLAY_NAME_MAX} characters.`;
  if (name.includes('@')) return 'Leave email addresses out of a display name.';
  if (new RegExp(`\\d{${DIGIT_RUN_LIMIT},}`).test(name)) return 'Leave long numbers out of a display name.';
  if (!/^[\p{L}][\p{L}\p{N} .'’-]*$/u.test(name)) {
    return 'Use letters, spaces, dots, hyphens or apostrophes only.';
  }
  return null;
}

/**
 * Rank by streak alone. Equal streaks share a rank and the next rank skips the
 * places they occupy, so two children on 5 days are both 3rd and the child
 * below them is 5th. The display name only decides reading order, never rank.
 */
export function rankCandidates(
  candidates: readonly BoardCandidate[],
  viewerId: string | null,
): BoardRow[] {
  const sorted = [...candidates].sort((a, b) =>
    b.streakDays - a.streakDays
    || a.displayName.localeCompare(b.displayName, 'en', { sensitivity: 'base' })
    || a.learnerId.localeCompare(b.learnerId));

  const rows: BoardRow[] = [];
  let previousStreak: number | null = null;
  let previousRank = 0;
  sorted.forEach((candidate, index) => {
    const rank = previousStreak === candidate.streakDays ? previousRank : index + 1;
    previousStreak = candidate.streakDays;
    previousRank = rank;
    rows.push({
      rank,
      displayName: candidate.displayName,
      streakDays: candidate.streakDays,
      isYou: viewerId !== null && candidate.learnerId === viewerId,
    });
  });
  return rows;
}

/** The rows a child sees: the top of the board, plus their own row when it falls below it. */
export function visibleBoard(rows: readonly BoardRow[], size = BOARD_SIZE): BoardRow[] {
  const top = rows.slice(0, size);
  if (top.some((row) => row.isYou)) return top;
  const own = rows.find((row) => row.isYou);
  return own ? [...top, own] : top;
}
