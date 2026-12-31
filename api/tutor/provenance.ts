import type {HintLevel,TutorOutcome,TutorProvenance} from "./types";
export interface ProvenanceInput {
 requestId:string;correlationId:string;idempotencyKey:string;timestampUtc:string;outcome:TutorOutcome;
 curriculumVersion:string;taskVersionId:string;hintLevel:HintLevel;providerId:string;modelVersion:string;
 fallbackUsed:boolean;piiRedacted:boolean;answerLeakBlocked:boolean;recommendationId?:string;recommendationRuleId?:string;
}
export function createTutorProvenance(input:ProvenanceInput):TutorProvenance{
 let status:TutorProvenance["status"]="DELIVERED";
 let validationOutcome:TutorProvenance["validationOutcome"]=input.piiRedacted?"PII_REDACTED_PASS":"PASS_NO_ANSWER_LEAK";
 if(input.outcome==="blocked_answer_leak"||input.answerLeakBlocked){status="BLOCKED_ANSWER_LEAK";validationOutcome="ANSWER_LEAK_BLOCKED";}
 else if(input.outcome==="blocked_safety"){status="BLOCKED_SAFETY";validationOutcome="SAFETY_DISTRESS_ESCALATED";}
 else if(input.fallbackUsed||input.outcome!=="delivered"){status="FALLBACK_USED";validationOutcome="STATIC_FALLBACK";}
 return {schemaVersion:"2.0.0",requestId:input.requestId,correlationId:input.correlationId,idempotencyKey:input.idempotencyKey,
  timestampUtc:input.timestampUtc,status,curriculumVersion:input.curriculumVersion,taskVersionId:input.taskVersionId,
  hintLevel:input.hintLevel,providerId:input.providerId,modelVersion:input.modelVersion,promptVersion:"math_hint_v0.2",
  fallbackUsed:input.fallbackUsed,validationOutcome,recommendationId:input.recommendationId,recommendationRuleId:input.recommendationRuleId};
}
