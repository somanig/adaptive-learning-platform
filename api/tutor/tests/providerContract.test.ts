import assert from "node:assert/strict";
import test from "node:test";
import {isProviderRequestWithinLimits,isProviderResponse,MOCK_PROVIDER_CAPABILITIES} from "../providerContract";
import {MockTutorProvider} from "../mockProvider";
import type {TutorProviderRequest,TutorProviderResponse} from "../types";
const request:TutorProviderRequest={correlationId:"corr-1",systemPrompt:"Tutor",userPayload:"Give one hint.",expectedSchemaId:"TutorHintV1",maxOutputTokens:200,timeoutMs:8000};
const response:TutorProviderResponse={status:"OK",providerId:"mock_adapter",modelVersion:"mock-v1",latencyMs:4,parsedJson:{text:"Try a diagram.",hintLevel:1}};
test("mock provider capabilities state local-only retention",()=>{
 assert.equal(MOCK_PROVIDER_CAPABILITIES.dataRetentionTier,"LOCAL_ONLY");
 assert.equal(MOCK_PROVIDER_CAPABILITIES.supportsCancellation,true);
});
test("mock provider capabilities publish bounded input and output limits",()=>{
 assert.equal(MOCK_PROVIDER_CAPABILITIES.maxInputTokens,1500);
 assert.equal(MOCK_PROVIDER_CAPABILITIES.maxOutputTokens,300);
});
test("valid provider response passes runtime validation",()=>{
 assert.equal(isProviderResponse(response),true);
});
test("all defined provider status values are accepted",()=>{
 for(const status of ["OK","TIMEOUT","RATE_LIMITED","PROVIDER_ERROR","SCHEMA_INVALID","CANCELLED"] as const){
  assert.equal(isProviderResponse({...response,status}),true);
 }
});
test("empty provider id is rejected",()=>{
 assert.equal(isProviderResponse({...response,providerId:" "}),false);
});
test("empty model version is rejected",()=>{
 assert.equal(isProviderResponse({...response,modelVersion:" "}),false);
});
test("negative provider latency is rejected",()=>{
 assert.equal(isProviderResponse({...response,latencyMs:-1}),false);
});
test("invalid parsed hint level is rejected",()=>{
 assert.equal(isProviderResponse({...response,parsedJson:{text:"hint",hintLevel:9 as 1}}),false);
});
test("valid provider request respects provider limits",()=>{
 assert.equal(isProviderRequestWithinLimits(request,new MockTutorProvider()),true);
});
test("request with no correlation id is rejected",()=>{
 assert.equal(isProviderRequestWithinLimits({...request,correlationId:" "},new MockTutorProvider()),false);
});
test("request with empty system prompt is rejected",()=>{
 assert.equal(isProviderRequestWithinLimits({...request,systemPrompt:" "},new MockTutorProvider()),false);
});
test("request with empty user payload is rejected",()=>{
 assert.equal(isProviderRequestWithinLimits({...request,userPayload:" "},new MockTutorProvider()),false);
});
test("request exceeding input capacity is rejected",()=>{
 assert.equal(isProviderRequestWithinLimits({...request,userPayload:"x".repeat(6001)},new MockTutorProvider()),false);
});
test("request exceeding output token capacity is rejected",()=>{
 assert.equal(isProviderRequestWithinLimits({...request,maxOutputTokens:301},new MockTutorProvider()),false);
});
test("request with zero timeout is rejected",()=>{
 assert.equal(isProviderRequestWithinLimits({...request,timeoutMs:0},new MockTutorProvider()),false);
});
