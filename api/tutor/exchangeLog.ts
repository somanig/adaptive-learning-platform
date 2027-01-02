// Builds one exchange log line. Only the fixed keys below are written, so
// child data (name, email, age, learner id, message, answer) can never leak in.

import type { TutorStore } from './ports';
import type { TutorExchangeLog } from './types';

export function toExchangeLog(entry: TutorExchangeLog): TutorExchangeLog {
  return {
    id: entry.id,
    at: entry.at,
    requestId: entry.requestId,
    intent: entry.intent,
    hintLevel: entry.hintLevel,
    status: entry.status,
    providerId: entry.providerId,
    modelVersion: entry.modelVersion,
    wasBlocked: entry.wasBlocked,
    wasFallback: entry.wasFallback,
    piiRedacted: entry.piiRedacted,
    distressDetected: entry.distressDetected,
  };
}

export async function writeExchangeLog(store: TutorStore, entry: TutorExchangeLog): Promise<void> {
  await store.saveExchange(toExchangeLog(entry));
}
