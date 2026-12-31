import assert from "node:assert/strict";
import test from "node:test";
import {MockTutorProvider} from "../mockProvider";
import type {TutorProviderRequest} from "../types";
const req:TutorProviderRequest={correlationId:"corr",systemPrompt:"Tutor",userPayload:JSON.stringify({fallbackHint:"Draw a model.",hintLevel:1}),expectedSchemaId:"TutorHintV1",maxOutputTokens:200,timeoutMs:8000};
test("mock adapter is deterministic for repeated identical requests",async()=>{
 const provider=new MockTutorProvider();
 const first=await provider.generate(req);
 const second=await provider.generate(req);
 assert.equal(first.rawText,second.rawText);
 assert.equal(first.modelVersion,second.modelVersion);
});
test("mock adapter uses the selected fallback hint from request payload",async()=>{
 const result=await new MockTutorProvider().generate(req);
 assert.equal(result.parsedJson?.text,"Draw a model.");
 assert.equal(result.parsedJson?.hintLevel,1);
});
test("mock adapter supports an injected deterministic response",async()=>{
 const result=await new MockTutorProvider(()=>"Try one small step.").generate(req);
 assert.equal(result.parsedJson?.text,"Try one small step.");
});
test("mock adapter records each request once",async()=>{
 const provider=new MockTutorProvider();
 await provider.generate(req);
 await provider.generate({...req,correlationId:"corr-2"});
 assert.equal(provider.requests.length,2);
 assert.deepEqual(provider.requests.map(item=>item.correlationId),["corr","corr-2"]);
});
test("mock adapter returns no external provider credentials",async()=>{
 const result=await new MockTutorProvider().generate(req);
 assert.equal("apiKey" in result,false);
 assert.equal("authorization" in result,false);
});
