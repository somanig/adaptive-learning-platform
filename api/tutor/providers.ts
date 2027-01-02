// Deterministic zero-cost provider ported from MockAIProviderAdapter in
// src/lib/aiTutor.ts. It makes no network calls and costs no tokens.

import type { TutorProvider, TutorProviderRequest, TutorProviderResult } from './ports';

const DEFAULT_FALLBACK = 'Let us break the problem down calmly one step at a time.';

export class DeterministicTutorProvider implements TutorProvider {
  public readonly providerId = 'mock_adapter';

  public async generate(request: TutorProviderRequest): Promise<TutorProviderResult> {
    if (request.signal?.aborted) {
      return {
        status: 'CANCELLED',
        providerId: this.providerId,
        modelVersion: 'deterministic-mock-v0.2',
        latencyMs: 0,
        errorCode: 'ABORTED',
      };
    }

    let parsed: { fallbackHint?: string } = {};
    try {
      parsed = JSON.parse(request.userPayload) as { fallbackHint?: string };
    } catch {
      parsed = { fallbackHint: request.userPayload };
    }

    const text =
      typeof parsed.fallbackHint === 'string' && parsed.fallbackHint.trim() !== ''
        ? parsed.fallbackHint
        : DEFAULT_FALLBACK;

    return {
      status: 'OK',
      providerId: this.providerId,
      modelVersion: 'deterministic-mock-v0.2',
      text,
      latencyMs: 0,
    };
  }
}
