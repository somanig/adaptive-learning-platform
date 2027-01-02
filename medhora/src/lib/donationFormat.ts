import type { DonationStatus } from './donationsApi';

export function formatMoney(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return `S$${(safe / 100).toFixed(2)}`;
}

export function formatAmountChoice(cents: number): string {
  return cents % 100 === 0 ? `S$${cents / 100}` : formatMoney(cents);
}

const STATUS_LABELS: Record<DonationStatus, string> = {
  awaiting_transfer: 'Waiting for your transfer',
  submitted: 'Waiting for MEDHORA to check',
  verified: 'Received',
  failed: 'Not matched',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export function donationStatusLabel(status: DonationStatus): string {
  return STATUS_LABELS[status] ?? 'Closed';
}

const STATUS_TONES: Record<DonationStatus, 'open' | 'waiting' | 'done' | 'closed'> = {
  awaiting_transfer: 'open',
  submitted: 'waiting',
  verified: 'done',
  failed: 'closed',
  cancelled: 'closed',
  refunded: 'closed',
};

export function donationStatusTone(status: DonationStatus): 'open' | 'waiting' | 'done' | 'closed' {
  return STATUS_TONES[status] ?? 'closed';
}

export function formatDonationDate(value: string | null): string {
  if (!value) return '';
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

// Whole dollars typed by a grown-up become whole cents. Anything with more than
// two decimal places is refused rather than rounded.
export function parseAmountToCents(input: string): number | null {
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}
