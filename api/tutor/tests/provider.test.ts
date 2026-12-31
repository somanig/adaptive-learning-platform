import assert from "node:assert/strict";
import test from "node:test";
import {MockTutorProvider} from "../mockProvider";
import type {TutorProviderRequest} from "../types";
const request:TutorProviderRequest={correlationId:"exchange-1",systemPrompt:"Tutor",userPayload:JSON.stringify({fallbackHint:"Try a diagram.",hintLevel:0}),expectedSchemaId:"TutorHintV1",maxOutputTokens:200,timeoutMs:8000};
test("mock provider returns deterministic local hint",async()=>{
 const provider=new MockTutorProvider();
 const response=await provider.generate(request);
 assert.equal(response.status,"OK");
 assert.equal(response.providerId,"mock_adapter");
 assert.equal(response.parsedJson?.text,"Try a diagram.");
});
test("mock provider returns model version and usage metadata",async()=>{
 const response=await new MockTutorProvider().generate(request);
 assert.equal(response.modelVersion,"deterministic-mock-v0.2");
 assert.ok(response.usage);
 assert.equal(response.latencyMs,4);
});
test("mock provider records request metadata once",async()=>{
 const provider=new MockTutorProvider();
 await provider.generate(request);
 assert.equal(provider.requests.length,1);
 assert.equal(provider.requests[0].correlationId,"exchange-1");
});
test("mock provider handles aborted signal",async()=>{
 const controller=new AbortController();
 controller.abort();
 const response=await new MockTutorProvider().generate({...request,signal:controller.signal});
 assert.equal(response.status,"CANCELLED");
 assert.equal(response.errorCode,"ABORTED");
});
