// The one tutor entry: ask(context). It checks the flag, the rate limit, the
// provider, strips personal data, filters the output and logs one line per call.

import { writeExchangeLog } from './exchangeLog';
import { isTutorEnabled } from './flags';
import { fallbackHintFor, hintLadderCandidate } from './hints';
import {
  REFUSAL_FLAG_OFF,
  REFUSAL_INVALID,
  REFUSAL_PROVIDER_MISSING,
  REFUSAL_RATE_LIMITED,
  REFUSAL_STORAGE,
} from './messages';
import { filterTutorOutput } from './outputFilter';
import type { FlagReader, TutorProvider, TutorProviderResult, TutorRateLimitDecision, TutorRateLimiter, TutorStore } from './ports';
import { buildTutorPrompt } from './prompts';
import { DISTRESS_MESSAGE } from './safety';
import type { TutorAskContext, TutorResponse, TutorStatus } from './types';
import { validateAskContext, type ValidatedContext } from './validation';

export interface TutorDeps {
  provider?: TutorProvider | null;
  store?: TutorStore | null;
  flags?: FlagReader | null;
  limiter?: TutorRateLimiter | null;
  clock?: () => Date;
  ids?: () => string;
}

export interface Tutor {
  ask(context: TutorAskContext): Promise<TutorResponse>;
}

let idCounter = 0;

function defaultIdGenerator(now: Date): string {
  idCounter += 1;
  return `tx_${now.getTime().toString(36)}_${idCounter.toString(36)}`;
}

function buildResponse(
  context: TutorAskContext,
  status: TutorStatus,
  text: string,
  extra: {
    wasBlocked?: boolean;
    wasFallback?: boolean;
    piiRedacted?: boolean;
    distressDetected?: boolean;
    refusalReason?: string;
  } = {},
): TutorResponse {
  return {
    status,
    text,
    intent: context.intent,
    hintLevel: context.hintLevel,
    wasBlocked: extra.wasBlocked ?? false,
    wasFallback: extra.wasFallback ?? false,
    piiRedacted: extra.piiRedacted ?? false,
    distressDetected: extra.distressDetected ?? false,
    ...(extra.refusalReason ? { refusalReason: extra.refusalReason } : {}),
  };
}

function baseContext(context: unknown): TutorAskContext {
  const raw = (context && typeof context === 'object' ? context : {}) as Partial<TutorAskContext>;
  const rawQuestion = (raw.question && typeof raw.question === 'object' ? raw.question : {}) as Partial<
    TutorAskContext['question']
  >;
  return {
    requestId: typeof raw.requestId === 'string' ? raw.requestId : '',
    callerKey: typeof raw.callerKey === 'string' ? raw.callerKey : '',
    intent: raw.intent === 'explain' ? 'explain' : 'hint',
    hintLevel: typeof raw.hintLevel === 'number' ? raw.hintLevel : 0,
    question: {
      questionId: typeof rawQuestion.questionId === 'string' ? rawQuestion.questionId : '',
      prompt: typeof rawQuestion.prompt === 'string' ? rawQuestion.prompt : '',
      canonicalAnswer: typeof rawQuestion.canonicalAnswer === 'string' ? rawQuestion.canonicalAnswer : '',
    },
    learnerMessage: typeof raw.learnerMessage === 'string' ? raw.learnerMessage : '',
  };
}

// Writes exactly one log line for the call, then returns the response.
// If the log write fails, the call fails closed with a safe refusal.
async function finish(
  deps: TutorDeps,
  context: TutorAskContext,
  now: Date,
  status: TutorStatus,
  text: string,
  extra: {
    wasBlocked?: boolean;
    wasFallback?: boolean;
    piiRedacted?: boolean;
    distressDetected?: boolean;
    refusalReason?: string;
    providerId?: string;
    modelVersion?: string;
  } = {},
): Promise<TutorResponse> {
  const response = buildResponse(context, status, text, extra);
  if (!deps.store) {
    return buildResponse(context, 'refused_storage', REFUSAL_STORAGE, { refusalReason: 'Exchange store is missing.' });
  }
  const log = {
    id: (deps.ids ?? (() => defaultIdGenerator(now)))(),
    at: now.toISOString(),
    requestId: context.requestId,
    intent: context.intent,
    hintLevel: context.hintLevel,
    status,
    providerId: extra.providerId ?? 'none',
    modelVersion: extra.modelVersion ?? 'none',
    wasBlocked: extra.wasBlocked ?? false,
    wasFallback: extra.wasFallback ?? false,
    piiRedacted: extra.piiRedacted ?? false,
    distressDetected: extra.distressDetected ?? false,
  };
  try {
    await writeExchangeLog(deps.store, log);
  } catch {
    return buildResponse(context, 'refused_storage', REFUSAL_STORAGE, { refusalReason: 'Exchange log write failed.' });
  }
  return response;
}

async function safeRateLimitCheck(
  limiter: TutorRateLimiter | null | undefined,
  key: string,
): Promise<TutorRateLimitDecision> {
  if (!limiter) return { allowed: false, retryAfterMs: 60_000 };
  try {
    return await Promise.resolve(limiter.check(key));
  } catch {
    return { allowed: false, retryAfterMs: 60_000 };
  }
}

export async function askTutor(deps: TutorDeps, rawContext: TutorAskContext): Promise<TutorResponse> {
  const now = (deps.clock ?? (() => new Date()))();
  const context = baseContext(rawContext);

  const flags = await isTutorEnabled(deps.flags);
  const validation = validateAskContext(rawContext);
  if (!validation.ok) {
    const errorContext = baseContext(rawContext);
    return finish(deps, errorContext, now, 'refused_invalid', REFUSAL_INVALID, {
      refusalReason: validation.reason,
    });
  }

  const value: ValidatedContext = validation.value;
  const validContext: TutorAskContext = {
    ...context,
    requestId: value.requestId,
    callerKey: value.callerKey,
    intent: value.intent,
    hintLevel: value.hintLevel,
    question: value.question,
    learnerMessage: value.learnerMessage,
  };

  if (!flags) {
    return finish(deps, validContext, now, 'refused_flag_off', REFUSAL_FLAG_OFF, {
      refusalReason: 'Tutor flag is off.',
    });
  }

  const limit = await safeRateLimitCheck(deps.limiter, value.callerKey);
  if (!limit.allowed) {
    return finish(deps, validContext, now, 'rate_limited', REFUSAL_RATE_LIMITED, {
      refusalReason: 'Rate limit reached.',
    });
  }

  if (!deps.provider) {
    return finish(deps, validContext, now, 'refused_provider_missing', REFUSAL_PROVIDER_MISSING, {
      refusalReason: 'No tutor provider is configured.',
    });
  }

  const rawFallback = hintLadderCandidate(value.question, value.hintLevel);
  const prompt = buildTutorPrompt(validContext, value.hintLevel, rawFallback);

  if (prompt.distressDetected) {
    return finish(deps, validContext, now, 'blocked_safety', prompt.calmMessage ?? DISTRESS_MESSAGE, {
      wasBlocked: true,
      distressDetected: true,
    });
  }

  let result: TutorProviderResult;
  try {
    result = await deps.provider.generate({
      correlationId: value.requestId,
      systemPrompt: prompt.systemPrompt,
      userPayload: prompt.userPayload,
      expectedSchemaId: value.intent === 'hint' ? 'TutorHintV1' : 'TutorExplainV1',
      maxOutputTokens: 200,
      timeoutMs: 8000,
    });
  } catch {
    result = {
      status: 'PROVIDER_ERROR',
      providerId: deps.provider.providerId,
      modelVersion: 'unknown',
      latencyMs: 0,
    };
  }

  const providerText = typeof result.text === 'string' ? result.text.trim() : '';
  const providerOk = result.status === 'OK' && providerText !== '';
  const candidateText = providerOk ? providerText : prompt.fallbackHint;

  const filtered = filterTutorOutput({
    candidateText,
    canonicalAnswer: value.question.canonicalAnswer,
    hintLevel: value.hintLevel,
    questionStem: value.question.prompt,
    allowedStemNumbers: value.question.stemAllowedNumbers ?? [],
  });

  const providerMeta = {
    providerId: typeof result.providerId === 'string' && result.providerId !== '' ? result.providerId : 'unknown',
    modelVersion: typeof result.modelVersion === 'string' && result.modelVersion !== '' ? result.modelVersion : 'unknown',
  };

  if (filtered.leaked) {
    return finish(deps, validContext, now, 'blocked_answer_leak', fallbackHintFor(value.hintLevel), {
      wasBlocked: true,
      wasFallback: true,
      piiRedacted: prompt.piiRedacted,
      providerId: providerMeta.providerId,
      modelVersion: providerMeta.modelVersion,
    });
  }

  const finalText = filtered.text === '' ? fallbackHintFor(value.hintLevel) : filtered.text;
  const wasFallback = !providerOk || filtered.text === '';
  const status: TutorStatus = wasFallback ? 'fallback' : 'delivered';

  return finish(deps, validContext, now, status, finalText, {
    wasFallback,
    piiRedacted: prompt.piiRedacted || filtered.filtered,
    providerId: providerMeta.providerId,
    modelVersion: providerMeta.modelVersion,
  });
}

export function createTutor(deps: TutorDeps): Tutor {
  return {
    ask(context: TutorAskContext): Promise<TutorResponse> {
      return askTutor(deps, context);
    },
  };
}
