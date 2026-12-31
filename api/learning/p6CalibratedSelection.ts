import type { LearningQuestion,QuestionPurpose } from './types';
import type { LearningQuestionReader } from './ports';
import { isQuestionEligibleForStudentDelivery,clampDifficulty } from './policy';
export interface CalibratedSelectionRequest{objectiveId:string;level:string;pathway:string;purpose?:QuestionPurpose;targetLevel:number;exposedQuestionIds:string[];recentVariantFamilies:string[];recentFormats:string[];allowPurposeFallback:boolean;}
/** Nearest reviewed P6 item, avoiding exposures, recent variants and formats. */
export async function selectCalibratedP6Question(r:CalibratedSelectionRequest,reader:LearningQuestionReader):Promise<LearningQuestion|null>{
 if(r.level!=='P6')return null;
 const exposed=new Set(r.exposedQuestionIds),families=new Set(r.recentVariantFamilies);
 const pool=await reader.listEligibleQuestions({objectiveId:r.objectiveId,level:r.level,pathway:r.pathway});
 const ranked=pool.filter(q=>isQuestionEligibleForStudentDelivery(q)&&q.level===r.level&&q.pathway===r.pathway&&(!r.purpose||r.allowPurposeFallback||q.purpose===r.purpose))
 .map(q=>({q,penalty:(r.purpose&&q.purpose!==r.purpose?10000:0)+(exposed.has(q.questionId)?1000:0)+(families.has(q.variantFamilyId)?100:0)+(r.recentFormats.includes(q.format)?15:0)+Math.abs(q.difficulty-clampDifficulty(r.targetLevel))*2}))
 .sort((a,b)=>a.penalty-b.penalty||a.q.questionId.localeCompare(b.q.questionId));
 return ranked.find(x=>!exposed.has(x.q.questionId))?.q??null;
}
