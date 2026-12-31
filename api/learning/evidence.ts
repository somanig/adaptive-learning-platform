import type { LearningAttempt,LearningState,MasteryUpdate,ObjectiveMastery } from './types';
function empty(learnerId:string,objectiveId:string,now:string):ObjectiveMastery{return{learnerId,objectiveId,state:'not_assessed',attempts:0,distinctEvidenceGroups:0,guidedCorrect:0,guidedTotal:0,independentCorrect:0,independentTotal:0,transferCorrect:0,transferTotal:0,retentionCorrect:0,retentionTotal:0,skippedCount:0,hintsUsed:0,maxHintLevelUsed:0,misconceptionTags:[],evidenceGroupIds:[],hasHistoricalDemonstration:false,lastObservedAt:null,updatedAt:now};}
function derive(m:ObjectiveMastery):LearningState{
 if(m.retentionTotal>0&&m.retentionCorrect===0&&m.hasHistoricalDemonstration)return'refresh_needed';
 if(m.hasHistoricalDemonstration&&m.retentionTotal===0)return'retention_check_due';
 if(m.independentTotal>0&&m.independentCorrect/m.independentTotal>=.8&&m.transferTotal>0&&m.transferCorrect/m.transferTotal>=.8&&m.distinctEvidenceGroups>=3)return'demonstrated_independently';
 if(m.independentCorrect>0)return'approaching_independent';
 if(m.guidedTotal>0)return'developing_with_support';
 return m.attempts>0?'evidence_gathering':'not_assessed';
}
/** Deterministic evidence reducer; retries within a session/variant share one evidence group. */
export function updateObjectiveLearningState(existing:ObjectiveMastery|undefined,a:LearningAttempt):MasteryUpdate{
 const p=existing??empty(a.learnerId,a.objectiveId,a.occurredAt);
 if(p.learnerId!==a.learnerId||p.objectiveId!==a.objectiveId)throw new Error('Attempt and mastery keys do not match.');
 if(!Number.isFinite(Date.parse(a.occurredAt)))throw new Error('Attempt timestamp is invalid.');
 const skipped=a.outcome==='skipped'||a.outcome==='invalid_format',correct=a.outcome==='correct';
 const independent=(a.sessionKind==='independent'||a.sessionKind==='transfer'||a.sessionKind==='retention')&&a.itemSource==='reviewed_bank'&&a.hintsUsed===0&&a.maxHintLevel===0;
 const guided=a.sessionKind==='guided'||(a.sessionKind==='independent'&&!independent);
 const group=a.sessionId+':'+a.variantFamilyId,groups=p.evidenceGroupIds.includes(group)?p.evidenceGroupIds:[...p.evidenceGroupIds,group];
 const m:ObjectiveMastery={...p,attempts:p.attempts+(skipped?0:1),distinctEvidenceGroups:groups.length,evidenceGroupIds:groups,
 guidedCorrect:p.guidedCorrect+(guided&&correct?1:0),guidedTotal:p.guidedTotal+(guided&&!skipped?1:0),
 independentCorrect:p.independentCorrect+(independent&&correct?1:0),independentTotal:p.independentTotal+(independent&&!skipped?1:0),
 transferCorrect:p.transferCorrect+(a.sessionKind==='transfer'&&correct?1:0),transferTotal:p.transferTotal+(a.sessionKind==='transfer'&&!skipped?1:0),
 retentionCorrect:p.retentionCorrect+(a.sessionKind==='retention'&&correct?1:0),retentionTotal:p.retentionTotal+(a.sessionKind==='retention'&&!skipped?1:0),
 skippedCount:p.skippedCount+(skipped?1:0),hintsUsed:p.hintsUsed+a.hintsUsed,maxHintLevelUsed:Math.max(p.maxHintLevelUsed,a.maxHintLevel),
 hasHistoricalDemonstration:p.hasHistoricalDemonstration||(independent&&correct),lastObservedAt:a.occurredAt,updatedAt:a.occurredAt};
 m.state=derive(m);
 return{mastery:m,changed:m.state!==p.state,reason:skipped?'Skipped responses are neutral.':independent&&correct?'Correct unassisted independent evidence recorded.':'Attempt evidence recorded without streak or ranking penalties.'};
}
