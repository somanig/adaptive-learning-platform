/** Normalize learner-visible prompt text after removing the purpose label. */
export function normalizeStudentFacingPrompt(prompt: string): string {
  return String(prompt ?? '')
    .normalize('NFKC')
    .replace(/^(guided practice|independent check|transfer challenge|retention recall)\s*[—-]\s*/i, '')
    .toLowerCase()
    .replace(/□/g, ' blank ')
    .replace(/[−–—]/g, ' minus ')
    .replace(/\+/g, ' plus ')
    .replace(/=/g, ' equals ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
