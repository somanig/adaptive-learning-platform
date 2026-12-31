import type { LearningAttempt,MasteryUpdate,ObjectiveMastery } from './types';
import type { AttemptsReader,MasteryStore } from './ports';
import { updateObjectiveLearningState } from './evidence';
export function applyAttempt(current:ObjectiveMastery|null|undefined,a:LearningAttempt):MasteryUpdate{return updateObjectiveLearningState(current??undefined,a);}
export async function recordAttempt(reader:AttemptsReader,store:MasteryStore,a:LearningAttempt):Promise<MasteryUpdate>{
 const history=await reader.listAttempts(a.learnerId,a.objectiveId);
 if(history.some(x=>x.id===a.id)){const current=await store.getMastery(a.learnerId,a.objectiveId);if(!current)throw new Error('Duplicate attempt exists without mastery state.');return{mastery:current,changed:false,reason:'Duplicate attempt ignored.'};}
 const current=await store.getMastery(a.learnerId,a.objectiveId),update=applyAttempt(current,a);await store.putMastery(update.mastery);return update;
}
