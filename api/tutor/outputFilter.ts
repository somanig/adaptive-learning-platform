// Output filter for provider text: blocks an answer leak, removes links and
// strips any personal data the provider may echo back.

import { checkHintForAnswerLeak } from './leakGuard';
import { redactPersonalData } from './safety';
import type { HintLevel } from './types';

const URL_PATTERN = /\bhttps?:\/\/\S+/gi;
const MAX_OUTPUT_CHARS = 1200;

export interface FilteredOutput {
  text: string;
  leaked: boolean;
  filtered: boolean;
  reason?: string;
  matchedToken?: string;
}

export interface OutputFilterInput {
  candidateText: string;
  canonicalAnswer: string;
  hintLevel: HintLevel;
  questionStem?: string;
  allowedStemNumbers?: readonly string[];
}

export function filterTutorOutput(input: OutputFilterInput): FilteredOutput {
  const trimmed = input.candidateText.trim().slice(0, MAX_OUTPUT_CHARS);

  const leak = checkHintForAnswerLeak(
    trimmed,
    input.canonicalAnswer,
    input.hintLevel,
    input.questionStem ?? '',
    input.allowedStemNumbers ?? [],
  );
  if (leak.leaked) {
    return {
      text: '',
      leaked: true,
      filtered: true,
      reason: leak.reason,
      matchedToken: leak.matchedToken,
    };
  }

  const withoutLinks = trimmed.replace(URL_PATTERN, '[link removed]');
  const redacted = redactPersonalData(withoutLinks);
  const changed = redacted.redacted || withoutLinks !== trimmed;

  return {
    text: redacted.text.trim(),
    leaked: false,
    filtered: changed,
  };
}
