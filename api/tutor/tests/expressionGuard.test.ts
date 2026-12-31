import assert from "node:assert/strict";
import test from "node:test";
import {checkDirectExpressionLeak} from "../expressionGuard";

test("blocks a direct algebraic expression",()=>{
 assert.deepEqual(checkDirectExpressionLeak("The expression is 2k + 4.","2k+4"),{leaked:true,matchedToken:"2k+4"});
});
test("blocks expression with different whitespace",()=>{
 assert.equal(checkDirectExpressionLeak("Use 3x - 7 next.","3x-7").leaked,true);
});
test("blocks case-insensitive direct expression",()=>{
 assert.equal(checkDirectExpressionLeak("Try 2K+4.","2k + 4").leaked,true);
});
test("does not block when expression is not present",()=>{
 assert.equal(checkDirectExpressionLeak("Draw a rectangle.","2k+4").leaked,false);
});
test("does not treat numeric answer with unit as expression",()=>{
 assert.equal(checkDirectExpressionLeak("The length is 12 cm.","12 cm").leaked,false);
});
test("does not treat a plain number as expression",()=>{
 assert.equal(checkDirectExpressionLeak("The result is 12.","12").leaked,false);
});
test("does not match a single-letter answer as a multi-character expression",()=>{
 assert.equal(checkDirectExpressionLeak("Try using x.","x").leaked,false);
});
