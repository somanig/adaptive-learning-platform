import type {TutorStore} from "./ports";
import type {TutorLogEntry,TutorOutcome} from "./types";
export interface LogMetadata {
 exchangeId:string;at:string;outcome:TutorOutcome;hintLevel:TutorLogEntry["hintLevel"];
 providerId:string;modelVersion:string;piiRedacted:boolean;answerLeakBlocked:boolean;latencyMs:number;
}
export function createTutorLogEntry(metadata:LogMetadata):TutorLogEntry{
 return {exchangeId:metadata.exchangeId,at:metadata.at,outcome:metadata.outcome,hintLevel:metadata.hintLevel,
  providerId:metadata.providerId,modelVersion:metadata.modelVersion,piiRedacted:metadata.piiRedacted,
  answerLeakBlocked:metadata.answerLeakBlocked,latencyMs:Math.max(0,Math.round(metadata.latencyMs))};
}
export async function logTutorExchange(store:TutorStore,metadata:LogMetadata):Promise<void>{
 await store.appendLog(createTutorLogEntry(metadata));
}
