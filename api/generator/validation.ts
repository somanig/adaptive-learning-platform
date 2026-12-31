import { AppError } from '../shared/errors';
import type { GeneratedCandidate, GeneratorTemplate } from './types';

const BANNED_TERMS = [
  'weapon', 'gun', 'knife', 'drug', 'alcohol', 'cigarette', 'vape',
  'gamble', 'betting', 'casino', 'self-harm',
];

export function validateCandidate(
  template: GeneratorTemplate,
  candidate: GeneratedCandidate,
): void {
  if (template.approved !== true) {
    throw new AppError('forbidden', 'Only approved generator templates may be used.');
  }
  if (!candidate.id.trim() || !candidate.objectiveId.trim() || !candidate.prompt.trim()) {
    throw new AppError('bad_request', 'Generated question fields are incomplete.');
  }
  if (candidate.prompt.length < 12 || candidate.prompt.length > 500) {
    throw new AppError('bad_request', 'Generated question is outside the allowed length.');
  }
  const normalizedPrompt = candidate.prompt.toLowerCase();
  if (BANNED_TERMS.some((term) => normalizedPrompt.includes(term))) {
    throw new AppError('bad_request', 'Generated question failed the content safety check.');
  }
  const computed = template.computeAnswer(candidate.parameters);
  if (computed !== candidate.answer) {
    throw new AppError('bad_request', 'Generated answer does not match the template calculation.');
  }
  const numericAnswer = Number(candidate.answer);
  if (!Number.isFinite(numericAnswer) || numericAnswer < 0 || numericAnswer > 1_000_000) {
    throw new AppError('bad_request', 'Generated answer is outside the allowed range.');
  }
  if (!Number.isSafeInteger(candidate.seed) || candidate.seed < 0) {
    throw new AppError('bad_request', 'Generated seed is invalid.');
  }
}
