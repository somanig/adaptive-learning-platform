import { GuardianError } from './errors';

// Month boundaries for the parent progress summary. A "month" is the calendar
// month in Singapore time, the same clock the streak and daily task use, so a
// session late on the last evening of a month lands in the month the parent
// expects. Each window is half-open: fromIso is included, untilIso is not.

export interface MonthWindow {
  key: string;
  label: string;
  fromIso: string;
  untilIso: string;
}

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MONTH_NAMES: readonly string[] = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SINGAPORE_OFFSET_MS = 8 * 60 * 60 * 1000;

function startOfMonthIso(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1) - SINGAPORE_OFFSET_MS).toISOString();
}

function windowFor(year: number, monthIndex: number): MonthWindow {
  const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  return {
    key,
    label: `${MONTH_NAMES[monthIndex] ?? 'Month'} ${year}`,
    fromIso: startOfMonthIso(year, monthIndex),
    untilIso: startOfMonthIso(year, monthIndex + 1),
  };
}

/**
 * The Singapore month key a timestamp falls in, as YYYY-MM.
 */
export function monthKeyOf(isoTimestamp: string): string | null {
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) return null;
  return new Date(parsed + SINGAPORE_OFFSET_MS).toISOString().slice(0, 7);
}

/**
 * Resolves the requested month (YYYY-MM, or nothing for the current month) into
 * a window. An unreadable month is refused instead of silently defaulting, so a
 * parent never reads one month believing it is another.
 */
export function resolveMonthWindow(month: unknown, now: Date): MonthWindow {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new GuardianError('invalid_input', 400, 'A valid reference date is required.');
  }
  if (month === undefined || month === null || month === '') {
    const currentKey = monthKeyOf(now.toISOString());
    if (!currentKey) throw new GuardianError('invalid_input', 400, 'A valid reference date is required.');
    const [year, monthNumber] = currentKey.split('-');
    return windowFor(Number(year), Number(monthNumber) - 1);
  }
  if (typeof month !== 'string') {
    throw new GuardianError('invalid_input', 400, 'month must be written as YYYY-MM.');
  }
  const trimmed = month.trim();
  const match = MONTH_PATTERN.exec(trimmed);
  if (!match) {
    throw new GuardianError('invalid_input', 400, 'month must be written as YYYY-MM.');
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (year < 2020 || year > 2100) {
    throw new GuardianError('invalid_input', 400, 'month must be written as YYYY-MM.');
  }
  return windowFor(year, monthIndex);
}
