import type {TutorProvider,TutorProviderCapabilities} from "./ports";
import type {TutorProviderRequest,TutorProviderResponse} from "./types";
export const MOCK_PROVIDER_CAPABILITIES:Readonly<TutorProviderCapabilities>={
 supportsJsonSchema:true,maxInputTokens:1500,maxOutputTokens:300,supportsCancellation:true,dataRetentionTier:"LOCAL_ONLY",
};
export function isProviderResponse(value:TutorProviderResponse):boolean {
 if(!value||typeof value!=="object")return false;
 if(!["OK","TIMEOUT","RATE_LIMITED","PROVIDER_ERROR","SCHEMA_INVALID","CANCELLED"].includes(value.status))return false;
 if(typeof value.providerId!=="string"||!value.providerId.trim())return false;
 if(typeof value.modelVersion!=="string"||!value.modelVersion.trim())return false;
 if(!Number.isFinite(value.latencyMs)||value.latencyMs<0)return false;
 if(value.parsedJson&&(typeof value.parsedJson.text!=="string"||![0,1,2,3,4].includes(value.parsedJson.hintLevel)))return false;
 return true;
}
export function isProviderRequestWithinLimits(request:TutorProviderRequest,provider:TutorProvider):boolean {
 if(!request.correlationId.trim()||!request.systemPrompt.trim()||!request.userPayload.trim())return false;
 if(request.userPayload.length>provider.capabilities.maxInputTokens*4)return false;
 if(request.maxOutputTokens<1||request.maxOutputTokens>provider.capabilities.maxOutputTokens)return false;
 if(request.timeoutMs<1)return false;
 if(request.signal?.aborted&&!provider.capabilities.supportsCancellation)return false;
 return true;
}
