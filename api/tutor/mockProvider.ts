import type {TutorProvider} from "./ports";
import {MOCK_PROVIDER_CAPABILITIES} from "./providerContract";
import type {TutorProviderRequest,TutorProviderResponse} from "./types";
export class MockTutorProvider implements TutorProvider {
 readonly id="mock_adapter";readonly capabilities=MOCK_PROVIDER_CAPABILITIES;
 readonly requests:TutorProviderRequest[]=[];
 constructor(private readonly responder?:(request:TutorProviderRequest)=>string){}
 async generate(request:TutorProviderRequest):Promise<TutorProviderResponse>{
  this.requests.push({...request});
  if(request.signal?.aborted)return {status:"CANCELLED",providerId:this.id,modelVersion:"deterministic-mock-v0.2",latencyMs:0,errorCode:"ABORTED"};
  let parsed:{fallbackHint?:string;hintLevel?:0|1|2|3|4}={};
  try{parsed=JSON.parse(request.userPayload) as {fallbackHint?:string;hintLevel?:0|1|2|3|4};}
  catch{parsed={fallbackHint:request.userPayload,hintLevel:0};}
  const hintLevel=parsed.hintLevel??0;
  const text=this.responder?.(request)??parsed.fallbackHint??"Let us break the problem down calmly one step at a time.";
  return {status:"OK",providerId:this.id,modelVersion:"deterministic-mock-v0.2",
   rawText:JSON.stringify({text,hintLevel}),parsedJson:{text,hintLevel},
   usage:{inputTokens:Math.min(240,request.userPayload.length),outputTokens:Math.min(80,text.length)},latencyMs:4};
 }
}
