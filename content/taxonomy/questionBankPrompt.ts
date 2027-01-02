// The topic taxonomy the question-bank authoring scripts write against.
//
// TASK-043 retired the root `src/` prototype and this module went with it, which
// left the P5 authoring pipeline (scripts/draft-p5-topics.ts) and its test
// importing a file that no longer existed. It is content taxonomy, not app code,
// so it lives here. The drafts in content/drafts/question-bank name these micro
// topic ids, and every officialTopicId they use is also in
// api/content/data/curriculumCatalog.ts.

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
