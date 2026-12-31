import type {TutorLogEntry,TutorProviderRequest,TutorProviderResponse} from "./types";
export interface TutorProviderCapabilities {
 supportsJsonSchema:boolean;maxInputTokens:number;maxOutputTokens:number;supportsCancellation:boolean;
 dataRetentionTier:"LOCAL_ONLY"|"NO_TRAIN_VERIFIED"|"DEV_SANDBOX_ONLY";
}
export interface TutorProvider {
 readonly id:string;readonly capabilities:TutorProviderCapabilities;
 generate(request:TutorProviderRequest):Promise<TutorProviderResponse>;
}
export interface TutorStore {
 consumeRateLimit(key:string,nowMs:number,limit:number,windowMs:number):Promise<boolean>;
 appendLog(entry:TutorLogEntry):Promise<void>;
 readLogs():Promise<readonly TutorLogEntry[]>;
}
export interface FlagReader {isEnabled(key:"tutor.enabled"):Promise<boolean>}
