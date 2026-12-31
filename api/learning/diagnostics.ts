import type { LearningQuestion,ObjectiveDefinition,ObjectiveMastery } from './types';
import type { LearningCatalog,LearningQuestionReader } from './ports';
import { isQuestionEligibleForStudentDelivery } from './policy';
export interface DiagnosticSelection{objective:ObjectiveDefinition;question:LearningQuestion;stage:'broad'|'targeted';}
export async function selectDiagnosticItems(level:string,pathway:string,progress:Readonly<Record<string,ObjectiveMastery>>,catalog:LearningCatalog,questions:LearningQuestionReader,maxBroad=3,exposedQuestionIds:readonly string[]=[]):Promise<DiagnosticSelection[]>{
 const exposed=new Set(exposedQuestionIds),out:DiagnosticSelection[]=[];
 const objectives=catalog.listObjectives(level,pathway).filter(o=>!progress[o.id]||['not_assessed','evidence_gathering'].includes(progress[o.id].state));
 for(const objective of objectives){if(out.length>=Math.max(0,Math.min(20,maxBroad)))break;
 const pool=await questions.listEligibleQuestions({objectiveId:objective.id,level,pathway,purpose:'guided_practice'});
 const q=pool.find(item=>isQuestionEligibleForStudentDelivery(item)&&!exposed.has(item.questionId));
 if(q)out.push({objective,question:q,stage:'broad'});}
 return out;
}
