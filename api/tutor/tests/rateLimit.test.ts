import assert from "node:assert/strict";
import test from "node:test";
import {consumeTutorRateLimit,DEFAULT_RATE_LIMIT,isValidRateLimitPolicy} from "../rateLimit";
import {InMemoryTutorStore} from "../memory";

test("default policy is eight requests per minute",()=>{
 assert.deepEqual(DEFAULT_RATE_LIMIT,{limit:8,windowMs:60_000});
});
test("accepts positive integer limit and window",()=>{
 assert.equal(isValidRateLimitPolicy({limit:3,windowMs:5000}),true);
});
test("rejects zero and negative limits",()=>{
 assert.equal(isValidRateLimitPolicy({limit:0,windowMs:1000}),false);
 assert.equal(isValidRateLimitPolicy({limit:-1,windowMs:1000}),false);
});
test("rejects fractional limit",()=>{
 assert.equal(isValidRateLimitPolicy({limit:1.5,windowMs:1000}),false);
});
test("rejects zero, negative and fractional windows",()=>{
 assert.equal(isValidRateLimitPolicy({limit:2,windowMs:0}),false);
 assert.equal(isValidRateLimitPolicy({limit:2,windowMs:-1}),false);
 assert.equal(isValidRateLimitPolicy({limit:2,windowMs:1.5}),false);
});
test("permits calls through the configured threshold",async()=>{
 const store=new InMemoryTutorStore();
 const policy={limit:2,windowMs:1000};
 assert.equal(await consumeTutorRateLimit(store,"opaque",100,policy),true);
 assert.equal(await consumeTutorRateLimit(store,"opaque",101,policy),true);
 assert.equal(await consumeTutorRateLimit(store,"opaque",102,policy),false);
});
test("empty caller key fails closed",async()=>{
 assert.equal(await consumeTutorRateLimit(new InMemoryTutorStore()," ",100),false);
});
test("non-finite clock fails closed",async()=>{
 assert.equal(await consumeTutorRateLimit(new InMemoryTutorStore(),"opaque",Number.NaN),false);
});
test("invalid policy fails closed",async()=>{
 assert.equal(await consumeTutorRateLimit(new InMemoryTutorStore(),"opaque",100,{limit:0,windowMs:1000}),false);
});
test("different caller keys have independent buckets",async()=>{
 const store=new InMemoryTutorStore();
 const policy={limit:1,windowMs:1000};
 assert.equal(await consumeTutorRateLimit(store,"a",100,policy),true);
 assert.equal(await consumeTutorRateLimit(store,"b",100,policy),true);
});
test("window expiry permits the next call",async()=>{
 const store=new InMemoryTutorStore();
 const policy={limit:1,windowMs:100};
 assert.equal(await consumeTutorRateLimit(store,"a",100,policy),true);
 assert.equal(await consumeTutorRateLimit(store,"a",200,policy),true);
});
