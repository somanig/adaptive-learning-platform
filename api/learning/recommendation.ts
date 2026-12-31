import type { LearningAttempt,ObjectiveMastery,Recommendation,QuestionPurpose } from './types';
import type { LearningCatalog,LearningQuestionReader } from './ports';
import { isQuestionEligibleForStudentDelivery } from './policy';
export interface RecommendationContext{learnerId:string;level:string;pathway:string;elapsedMinutes?:number;priorityStrand?:string;exposedQuestionIds?:string[];recentVariantFamilies?:string[];recentFormats?:string[];maxSuggestedMinutes?:number;}
/** Deterministic objective scoring, prerequisite bridge, purpose routing and safe question retrieval. */
export async function runRecommendationPipeline(c:RecommendationContext,p:Readonly<Record<string,ObjectiveMastery>>,attempts:readonly LearningAttempt[],catalog:LearningCatalog,reader:LearningQuestionReader):Promise<Recommendation|null>{
 const pool=catalog.listObjectives(c.level,c.pathway);if(!pool.length)return null;
 if((c.elapsedMinutes??0)>=(c.maxSuggestedMinutes??25))return{objective:pool[0],purpose:'guided_practice',reasonType:'session_pause_prompt',ruleId:'AGE_DURATION_POLICY',headline:'Good stopping point for today',rationale:'Offer a gentle pause without pressure.'};
 const ranked=pool.map(o=>{const m=p[o.id];let score=30,rule='RULE_NEW_OBJECTIVE',purpose:QuestionPurpose='guided_practice';
 if(m?.state==='refresh_needed'||m?.state==='retention_check_due'){score=70;rule=m.state==='refresh_needed'?'RULE_REFRESH_NEEDED':'RULE_RETENTION_DUE';purpose='retention_check';}
 else if(m?.state==='approaching_independent'){score=58;rule='RULE_TRANSFER_CHECK';purpose='transfer';}
 else if(m&&['evidence_gathering','in_progress','developing_with_support'].includes(m.state)){score=50;rule='RULE_ACTIVE_SCAFFOLD';}
 else if(m?.state==='demonstrated_independently'){score=20;rule='RULE_SPACED_REVISIT';purpose='retention_check';}
 if(c.priorityStrand===o.strand)score+=12;return{o,score,rule,purpose};}).sort((a,b)=>b.score-a.score||a.o.code.localeCompare(b.o.code));
 for(const candidate of ranked){const prerequisite=candidate.o.prerequisites.find(id=>p[id]&&p[id].state!=='demonstrated_independently');
 const objective=prerequisite?catalog.getObjective(prerequisite)??candidate.o:candidate.o;
 const qs=await reader.listEligibleQuestions({objectiveId:objective.id,level:c.level,pathway:c.pathway,purpose:candidate.purpose});
 const q=qs.filter(isQuestionEligibleForStudentDelivery).filter(x=>!(c.exposedQuestionIds??[]).includes(x.questionId)).sort((a,b)=>a.questionId.localeCompare(b.questionId))[0];
 if(!q)continue;
 const reasonType=candidate.purpose==='transfer'?'transfer_check':candidate.purpose==='retention_check'?'retention_check':'guided_practice';
 return{objective,purpose:candidate.purpose,reasonType,ruleId:candidate.rule,headline:'A useful next step',rationale:prerequisite?'A prerequisite needs a short revisit first.':'Selected from current learning evidence.',selectedQuestion:q};}
 const first=ranked[0];return{objective:first.o,purpose:first.purpose,reasonType:'content_unavailable',ruleId:'CONTENT_GAP',headline:'No suitable question is available yet',rationale:'The engine will not substitute an unrelated objective.'};
}
