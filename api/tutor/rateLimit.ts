import type {TutorStore} from "./ports";
export interface RateLimitPolicy {limit:number;windowMs:number}
export const DEFAULT_RATE_LIMIT:Readonly<RateLimitPolicy>={limit:8,windowMs:60_000};
export function isValidRateLimitPolicy(policy:RateLimitPolicy):boolean{
 return Number.isSafeInteger(policy.limit)&&policy.limit>0&&Number.isSafeInteger(policy.windowMs)&&policy.windowMs>0;
}
export async function consumeTutorRateLimit(store:TutorStore,key:string,nowMs:number,policy:RateLimitPolicy=DEFAULT_RATE_LIMIT):Promise<boolean>{
 if(!key.trim()||!Number.isFinite(nowMs)||!isValidRateLimitPolicy(policy))return false;
 return store.consumeRateLimit(key,nowMs,policy.limit,policy.windowMs);
}
