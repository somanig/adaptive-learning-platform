import type { LearningQuestion } from './types';
/** Fail closed: only active, published, reviewed, non-quarantined records can be delivered. */
export function isQuestionEligibleForStudentDelivery(q: LearningQuestion): boolean {
 return q.publicationStatus==='published'&&q.isActive&&q.quarantineStatus==='none'&&!q.requiresHumanReview&&q.source==='reviewed_bank';
}
export function clampDifficulty(value:number):number{return Math.max(1,Math.min(10,Math.round(Number.isFinite(value)?value:1)));}
