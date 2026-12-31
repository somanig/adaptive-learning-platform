import assert from "node:assert/strict";
import test from "node:test";
import {createTutorLogEntry} from "../logger";

const metadata={
 exchangeId:"exchange-sample",at:"2027-01-01T00:00:00.000Z",outcome:"delivered" as const,hintLevel:1 as const,
 providerId:"mock_adapter",modelVersion:"mock-v1",piiRedacted:true,answerLeakBlocked:false,latencyMs:7,
};
test("log metadata includes exchange id, timestamp and outcome",()=>{
 const row=createTutorLogEntry(metadata);
 assert.equal(row.exchangeId,"exchange-sample");
 assert.equal(row.at,metadata.at);
 assert.equal(row.outcome,"delivered");
});
test("log metadata includes hint level and provider version",()=>{
 const row=createTutorLogEntry(metadata);
 assert.equal(row.hintLevel,1);
 assert.equal(row.providerId,"mock_adapter");
 assert.equal(row.modelVersion,"mock-v1");
});
test("log metadata records redaction and leak status",()=>{
 const row=createTutorLogEntry(metadata);
 assert.equal(row.piiRedacted,true);
 assert.equal(row.answerLeakBlocked,false);
});
test("log metadata has no personal or learning content fields",()=>{
 const row=createTutorLogEntry(metadata);
 const keys=Object.keys(row);
 for(const key of ["email","name","childId","learnerId","taskVersionId","prompt","answer","canonicalAnswer","rateLimitKey"]){
  assert.equal(keys.includes(key),false,key);
 }
});
test("log metadata does not copy arbitrary extra properties",()=>{
 const row=createTutorLogEntry({...metadata,extraPersonalText:"synthetic private text"} as typeof metadata);
 assert.equal("extraPersonalText" in row,false);
 assert.equal(JSON.stringify(row).includes("synthetic private text"),false);
});
