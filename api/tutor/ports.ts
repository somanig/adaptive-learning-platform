// Ports for the tutor module: provider, exchange store, flag reader and rate
// limit. No vendor types, no network, no database client here.

import type { TutorExchangeLog } from './types';

export interface TutorProviderRequest {
  correlationId: string;
  systemPrompt: string;
  userPayload: string;
  expectedSchemaId: 'TutorHintV1' | 'TutorExplainV1';
  maxOutputTokens: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

export type TutorProviderStatus =
  | 'OK'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'PROVIDER_ERROR'
  | 'SCHEMA_INVALID'
  | 'CANCELLED';

export interface TutorProviderResult {
  status: TutorProviderStatus;
  providerId: string;
  modelVersion: string;
  text?: string;
  latencyMs: number;
  errorCode?: string;
}

// One adapter per AI provider. The module never imports a vendor SDK.
export interface TutorProvider {
  readonly providerId: string;
  generate(request: TutorProviderRequest): Promise<TutorProviderResult>;
}

// Exchange log storage. Writes one line per exchange, with no child data.
export interface TutorStore {
  saveExchange(entry: TutorExchangeLog): Promise<void>;
  listExchanges(): Promise<TutorExchangeLog[]>;
}

// Reads the `tutor.enabled` flag. Any missing or unreadable value means off.
export interface FlagReader {
  isEnabled(key: string): Promise<boolean>;
}

export interface TutorRateLimitDecision {
  allowed: boolean;
  retryAfterMs: number;
}

// Small rate-limit interface so the module does not import api/shared/.
export interface TutorRateLimiter {
  check(key: string): TutorRateLimitDecision | Promise<TutorRateLimitDecision>;
}

export type TutorClock = () => Date;
