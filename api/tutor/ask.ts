import type {FlagReader,TutorProvider,TutorStore} from "./ports";
import {fallbackHint,selectHintLadderText} from "./fallbackHints";
import {logTutorExchange} from "./logger";
import {buildProviderRequest} from "./prompt";
import {isValidPromptText} from "./privacy";
import {consumeTutorRateLimit,DEFAULT_RATE_LIMIT,type RateLimitPolicy} from "./rateLimit";
import {runSafetyGate} from "./safety";
import {runSafetyPreScreen} from "./safetyPreScreen";
import {filterTutorOutput} from "./outputFilter";
import {isProviderResponse,isProviderRequestWithinLimits} from "./providerContract";
import {createTutorProvenance} from "./provenance";
import type {HintLevel,TutorContext,TutorOutcome,TutorResult} from "./types";
export interface TutorDependencies {
 flags:FlagReader;store:TutorStore;provider?:TutorProvider;now?:()=>number;createId?:()=>string;rateLimit?:RateLimitPolicy;
}
export interface TutorService {ask(context:TutorContext):Promise<TutorResult>}
const REFUSAL="The tutor is not available right now. Please continue with your lesson hints.";
const CURRICULUM_VERSION="MOE-MATH-2021-ref-v1";
function isHintLevel(value:number):value is HintLevel{return Number.isInteger(value)&&value>=0&&value<=4}
function validContext(context:TutorContext):boolean{
 return typeof context.taskVersionId==="string"&&context.taskVersionId.trim().length>0&&isValidPromptText(context.prompt)
  &&typeof context.canonicalAnswer==="string"&&context.canonicalAnswer.trim().length>0
  &&typeof context.rateLimitKey==="string"&&context.rateLimitKey.trim().length>0;
}
export function createTutorService(dependencies:TutorDependencies):TutorService{
 const now=dependencies.now??Date.now;
 const createId=dependencies.createId??(()=>`corr_${now()}_${Math.random().toString(36).slice(2,6)}`);
 return {async ask(context:TutorContext):Promise<TutorResult>{
  const started=now(),exchangeId=createId(),level=context.hintLevel;
  let outcome:TutorOutcome="refused",providerId="none",modelVersion="none",piiRedacted=false,answerLeakBlocked=false;
  let text=REFUSAL,ok=false,fallback=false,logged=false;
  const finish=async():Promise<TutorResult>=>{
   if(!logged){logged=true;try{await logTutorExchange(dependencies.store,{exchangeId,at:new Date(now()).toISOString(),
    outcome,hintLevel:isHintLevel(level)?level:0,providerId,modelVersion,piiRedacted,answerLeakBlocked,latencyMs:now()-started});}
    catch{outcome="refused";text=REFUSAL;ok=false;fallback=false;}}
   const safeLevel:HintLevel=isHintLevel(level)?level:0;
   const provenance=createTutorProvenance({requestId:`req_${exchangeId}`,correlationId:exchangeId,
    idempotencyKey:`idem_${context.taskVersionId}_L${safeLevel}_${exchangeId}`,timestampUtc:new Date(now()).toISOString(),
    outcome,curriculumVersion:context.curriculumVersion??CURRICULUM_VERSION,
    taskVersionId:typeof context.taskVersionId==="string"?context.taskVersionId:"unknown",hintLevel:safeLevel,
    providerId,modelVersion,fallbackUsed:fallback,piiRedacted,answerLeakBlocked,
    recommendationId:context.recommendationId,recommendationRuleId:context.recommendationRuleId});
   return {ok,outcome,hintLevel:safeLevel,hintText:text,text,wasBlocked:outcome!=="delivered"&&outcome!=="fallback",
    wasFallback:fallback,blocked:outcome!=="delivered"&&outcome!=="fallback",fallback,exchangeId,provenance};
  };
  try{
   if(!isHintLevel(level))return finish();
   let enabled=false;
   try{enabled=await dependencies.flags.isEnabled("tutor.enabled");}catch{enabled=false;}
   if(!enabled||!dependencies.provider)return finish();

   const preSafety=runSafetyPreScreen(context.prompt);
   if(!preSafety.safeToProceed){
    outcome="blocked_safety";
    text=preSafety.calmMessage??REFUSAL;
    return finish();
   }
   piiRedacted=preSafety.piiRedacted;

   const safety=runSafetyGate(context);
   if(!safety.safeToProceed){
    outcome="blocked_safety";
    text=safety.message??REFUSAL;
    return finish();
   }
   if(!validContext(context))return finish();

   const allowed=await consumeTutorRateLimit(
    dependencies.store,context.rateLimitKey,now(),dependencies.rateLimit??DEFAULT_RATE_LIMIT,
   );
   if(!allowed){outcome="rate_limited";return finish();}

   const selected=selectHintLadderText(context.hintLadder,level);
   const safeContext={...context,prompt:preSafety.sanitizedText};
   const built=buildProviderRequest(exchangeId,safeContext,selected.text);
   piiRedacted=piiRedacted||built.piiRedacted;
   providerId=dependencies.provider.id;
   modelVersion="unknown";
   if(!isProviderRequestWithinLimits(built.request,dependencies.provider))return finish();

   const response=await dependencies.provider.generate(built.request);
   if(!isProviderResponse(response)){
    outcome="provider_error";
    text=fallbackHint(level);
    fallback=true;
    return finish();
   }
   providerId=response.providerId;
   modelVersion=response.modelVersion;
   const candidate=response.parsedJson?.text??selected.text;

   if(response.status!=="OK"){
    outcome="fallback";
    text=fallbackHint(level);
    fallback=true;
    return finish();
   }

   const filtered=filterTutorOutput(candidate,safeContext);
   if(!filtered.accepted){
    if(filtered.reason==="answer_leak"){
     outcome="blocked_answer_leak";
     answerLeakBlocked=true;
    }else outcome="fallback";
    text=fallbackHint(level);
    fallback=true;
    return finish();
   }

   outcome="delivered";
   text=filtered.text;
   fallback=selected.fallbackUsed;
   ok=true;
   return finish();
  }catch{
   outcome="provider_error";
   text=isHintLevel(level)?fallbackHint(level):REFUSAL;
   fallback=isHintLevel(level);
   return finish();
  }
 }};
}
export async function ask(context:TutorContext,dependencies:TutorDependencies):Promise<TutorResult>{
 return createTutorService(dependencies).ask(context);
}
