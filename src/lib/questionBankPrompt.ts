/**
 * Normalise the text that learners actually see.
 * Purpose labels are intentionally removed because the question-bank generator
 * strips them before delivery; they must not make otherwise identical items
 * appear unique during authoring validation.
 */
export function normalizeStudentFacingPrompt(prompt: string): string {
  return String(prompt ?? '')
    .normalize('NFKC')
    .replace(/^(guided practice|independent check|transfer challenge|retention recall)\\s*[—-]\\s*/i, '')
    .toLowerCase()
    .replace(/□/g, ' blank ')
    .replace(/[−–—]/g, ' minus ')
    .replace(/\\+/g, ' plus ')
    .replace(/=/g, ' equals ')
    .replace(/[^\\p{L}\\p{N}]+/gu, ' ')
    .trim();
}
