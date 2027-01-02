import type { User } from 'firebase/auth';
import { medhoraRequest } from './api';

export type DonationStatus =
  | 'awaiting_transfer'
  | 'submitted'
  | 'verified'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export type DonationCause = {
  id: string;
  title: string;
  summary: string;
  purpose: string;
  minAmountCents: number;
  maxAmountCents: number;
  suggestedAmounts: number[];
  currency: 'SGD';
};

export type Donation = {
  id: string;
  reference: string;
  causeId: string;
  causeTitle: string;
  amountCents: number;
  currency: 'SGD';
  status: DonationStatus;
  transferReference: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DonorTotals = {
  verifiedCents: number;
  verifiedCount: number;
  pendingCents: number;
  pendingCount: number;
};

export type PaymentDetails = { paynowNumber: string; paynowName: string | null };

export type DonationCausesReply = {
  causes: DonationCause[];
  paymentsEnabled: boolean;
  canDonate: boolean;
  role: string;
};

export type DonationHistoryReply = {
  donations: Donation[];
  totals: DonorTotals;
  paymentsEnabled: boolean;
  canDonate: boolean;
  payment: PaymentDetails | null;
};

export type CreateDonationReply = {
  donation: Donation;
  created: boolean;
  payment: PaymentDetails | null;
};

export function loadDonationCauses(user: User): Promise<DonationCausesReply> {
  return medhoraRequest<DonationCausesReply>(user, '/api/donations/causes');
}

export function loadDonationHistory(user: User): Promise<DonationHistoryReply> {
  return medhoraRequest<DonationHistoryReply>(user, '/api/donations/me');
}

export function createDonationRequest(
  user: User,
  input: { causeId: string; amountCents: number; idempotencyKey: string },
): Promise<CreateDonationReply> {
  return medhoraRequest<CreateDonationReply>(user, '/api/donations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function markDonationSent(user: User, donationId: string, transferReference: string): Promise<{ donation: Donation }> {
  return medhoraRequest<{ donation: Donation }>(user, `/api/donations/${encodeURIComponent(donationId)}/submitted`, {
    method: 'POST',
    body: JSON.stringify({ transferReference: transferReference.trim() || null }),
  });
}

export function cancelDonationRequest(user: User, donationId: string): Promise<{ donation: Donation }> {
  return medhoraRequest<{ donation: Donation }>(user, `/api/donations/${encodeURIComponent(donationId)}/cancel`, {
    method: 'POST',
  });
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  let key = '';
  for (let index = 0; index < 32; index += 1) {
    key += Math.floor(Math.random() * 36).toString(36);
  }
  return key;
}
