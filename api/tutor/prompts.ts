// Prompt builder. Personal data is stripped before any text can reach a
// provider, and the canonical answer is never put in the prompt.

import { redactPersonalData, runSafetyPreScreen } from './safety';
import type { HintLevel, TutorAskContext, TutorIntent } from './types';

export const PROMPT_VERSION = 'math_hint_v0.2';

const SYSTEM_PROMPTS: Readonly<Record<TutorIntent, string>> = {
  hint: 'Calm SG Primary Math tutor. Give one small hint step at a time. Never reveal the final answer in L0-L3. Never ask for or repeat personal data.',
  explain: 'Calm SG Primary Math tutor. Explain the method with a parallel worked example. Never reveal the final answer of the original question. Never ask for or repeat personal data.',
};

export interface BuiltPrompt {
  systemPrompt: string;
  userPayload: string;
  fallbackHint: string;
  piiRedacted: boolean;
  distressDetected: boolean;
  calmMessage?: string;
}

export function buildTutorPrompt(
  context: TutorAskContext,
  hintLevel: HintLevel,
  rawFallbackHint: string,
): BuiltPrompt {
  const messageScreen = runSafetyPreScreen(context.learnerMessage ?? '');
  if (messageScreen.distressDetected) {
    return {
      systemPrompt: SYSTEM_PROMPTS[context.intent],
      userPayload: '',
      fallbackHint: '',
      piiRedacted: false,
      distressDetected: true,
      calmMessage: messageScreen.calmMessage,
    };
  }

  const promptScreen = redactPersonalData(context.question.prompt);
  const hintScreen = redactPersonalData(rawFallbackHint);
  const piiRedacted = messageScreen.piiRedacted || promptScreen.redacted || hintScreen.redacted;

  const payload = {
    intent: context.intent,
    hintLevel,
    questionPrompt: promptScreen.text,
    learnerMessage: messageScreen.sanitizedText,
    fallbackHint: hintScreen.text,
  };

  return {
    systemPrompt: SYSTEM_PROMPTS[context.intent],
    userPayload: JSON.stringify(payload),
    fallbackHint: hintScreen.text,
    piiRedacted,
    distressDetected: false,
  };
}
