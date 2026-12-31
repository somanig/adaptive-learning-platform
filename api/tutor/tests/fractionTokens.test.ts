import assert from "node:assert/strict";
import test from "node:test";
import {extractFractionsFromText,FRACTION_WORD_MAP,isFractionLiteralPresentInStem} from "../fractionTokens";

test("fraction vocabulary contains the prototype half, quarter and thirds",()=>{
 assert.equal(FRACTION_WORD_MAP.half,"1/2");
 assert.equal(FRACTION_WORD_MAP.quarter,"1/4");
 assert.equal(FRACTION_WORD_MAP["one third"],"1/3");
 assert.equal(FRACTION_WORD_MAP["two thirds"],"2/3");
});
test("fraction vocabulary contains fifths",()=>{
 assert.equal(FRACTION_WORD_MAP["one fifth"],"1/5");
 assert.equal(FRACTION_WORD_MAP["two fifths"],"2/5");
 assert.equal(FRACTION_WORD_MAP["three fifths"],"3/5");
 assert.equal(FRACTION_WORD_MAP["four fifths"],"4/5");
});
test("extracts numeric fractions with optional spaces",()=>{
 assert.deepEqual(extractFractionsFromText("Use 3/4 then 2 / 5."),["3/4","2/5"]);
});
test("extracts half and one-half wording",()=>{
 assert.deepEqual(extractFractionsFromText("Take half, then one half and one-half."),["1/2","1/2","1/2"]);
});
test("extracts quarter wording",()=>{
 assert.deepEqual(extractFractionsFromText("One quarter is the same as a quarter."),["1/4","1/4"]);
});
test("extracts three-quarters with a hyphen",()=>{
 assert.deepEqual(extractFractionsFromText("Three-quarters of the shape is shaded."),["3/4"]);
});
test("extracts three quarters with a space",()=>{
 assert.deepEqual(extractFractionsFromText("Three quarters of the shape is shaded."),["3/4","3/4"]);
});
test("extracts two thirds",()=>{
 assert.deepEqual(extractFractionsFromText("Two thirds are shaded."),["2/3"]);
});
test("matches a fraction when the stem includes whitespace around slash",()=>{
 assert.equal(isFractionLiteralPresentInStem("1/2","Shade 1 / 2 of the shape."),true);
});
test("does not match a fraction absent from the stem",()=>{
 assert.equal(isFractionLiteralPresentInStem("3/4","Shade one part."),false);
});
test("does not confuse fraction prefix with a larger digit token",()=>{
 assert.equal(isFractionLiteralPresentInStem("1/2","The answer is 11/20."),false);
});
test("empty text returns no fractions",()=>{
 assert.deepEqual(extractFractionsFromText(""),[]);
});
