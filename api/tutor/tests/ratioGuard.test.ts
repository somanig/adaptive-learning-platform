import assert from "node:assert/strict";
import test from "node:test";
import {checkEquivalentRatioLeak} from "../ratioGuard";

test("blocks canonical ratio repeated exactly",()=>{
 assert.deepEqual(checkEquivalentRatioLeak("The ratio is 2:3.","2:3"),{leaked:true,matchedToken:"2:3"});
});
test("blocks equivalent ratio with scaled terms",()=>{
 assert.equal(checkEquivalentRatioLeak("Compare 4 : 6.","2:3").leaked,true);
});
test("blocks another equivalent scale",()=>{
 assert.equal(checkEquivalentRatioLeak("The groups are in ratio 10:15.","2:3").leaked,true);
});
test("does not block a ratio in reverse order",()=>{
 assert.equal(checkEquivalentRatioLeak("The ratio is 3:2.","2:3").leaked,false);
});
test("does not block unrelated ratio values",()=>{
 assert.equal(checkEquivalentRatioLeak("The ratio is 3:4.","2:3").leaked,false);
});
test("does not run ratio logic for a numeric answer",()=>{
 assert.equal(checkEquivalentRatioLeak("Use 2:3 to compare.","24").leaked,false);
});
test("does not run ratio logic for fraction canonical answer",()=>{
 assert.equal(checkEquivalentRatioLeak("Use 3:4.","3/4").leaked,false);
});
test("canonical ratio whitespace is supported",()=>{
 assert.equal(checkEquivalentRatioLeak("The ratio is 4:6.","2 : 3").leaked,true);
});
test("returns the exact matched ratio token for diagnostics",()=>{
 assert.equal(checkEquivalentRatioLeak("Try 8 : 12 as a comparison.","2:3").matchedToken,"8 : 12");
});
test("zero ratio terms do not throw",()=>{
 assert.equal(checkEquivalentRatioLeak("Try 0:0.","0:0").leaked,true);
});
