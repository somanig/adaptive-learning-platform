import assert from "node:assert/strict";
import test from "node:test";
import {extractCompoundNumberWords,extractEquationResults,extractNumbersFromText,extractNumericLiterals,extractSingleNumberWords} from "../numberTokens";

test("extracts all arithmetic operators from inline equation results",()=>{
 const text="3 + 5 = 8; 10 - 6 = 4; 6 × 4 = 24; 6 * 4 = 24; 8 / 2 = 4; 8 ÷ 2 = 4.";
 const tokens=extractEquationResults(text);
 assert.equal(tokens.length,12);
 assert.ok(tokens.every(token=>token.isEquationResult===true));
 assert.ok(tokens.some(token=>token.raw==="3 + 5 = 8"));
 assert.ok(tokens.some(token=>token.raw==="6 × 4 = 24"));
});
test("equation parser recognises unicode minus",()=>{
 const tokens=extractEquationResults("10 − 6 = 4");
 assert.ok(tokens.some(token=>token.value===4));
});
test("equation parser does not invent a result for division by zero",()=>{
 const tokens=extractEquationResults("8 / 0 = 0");
 assert.equal(tokens.length,1);
 assert.equal(tokens[0].value,0);
});
test("compound number words are parsed as one token",()=>{
 const tokens=extractCompoundNumberWords("twenty-four and thirty seven");
 assert.deepEqual(tokens.map(token=>token.value),[24,37]);
});
test("single number words are parsed individually",()=>{
 const tokens=extractSingleNumberWords("zero one nine ten eleven nineteen twenty ninety");
 assert.deepEqual(tokens.map(token=>token.value),[0,1,9,10,11,19,20,90]);
});
test("compound number fragments are not double counted as separate words",()=>{
 const tokens=extractNumbersFromText("twenty-four");
 assert.equal(tokens.filter(token=>token.value===20).length,0);
 assert.equal(tokens.filter(token=>token.value===4).length,0);
 assert.equal(tokens.some(token=>token.value===24),true);
});
test("standalone numeric values are parsed",()=>{
 const tokens=extractNumericLiterals("There are 12 counters and 3 groups.");
 assert.deepEqual(tokens.map(token=>token.value),[12,3]);
});
test("decimal numeric values are preserved",()=>{
 const tokens=extractNumericLiterals("The length is 0.75 m.");
 assert.ok(tokens.some(token=>token.value===0.75));
});
test("percentage numeric values yield both raw and fractional values",()=>{
 const tokens=extractNumericLiterals("50% of the class.");
 assert.ok(tokens.some(token=>token.value===0.5));
 assert.ok(tokens.some(token=>token.value===50));
});
test("fraction numerators and denominators are not extracted as standalone numbers",()=>{
 const tokens=extractNumericLiterals("The fraction is 3/4.");
 assert.equal(tokens.length,0);
});
test("measurement suffixes remain attached to token text",()=>{
 const tokens=extractNumericLiterals("12 cm, 5 kg and 8 l.");
 assert.deepEqual(tokens.map(token=>token.raw),["12 cm","5 kg","8 l"]);
});
test("currency values retain the currency symbol in raw token",()=>{
 const tokens=extractNumericLiterals("The cost is $12.");
 assert.equal(tokens[0].raw,"$12");
 assert.equal(tokens[0].value,12);
});
test("combined extraction includes equations, words and literals",()=>{
 const tokens=extractNumbersFromText("six groups contain 24 items; 6 × 4 = 24.");
 assert.ok(tokens.some(token=>token.value===6));
 assert.ok(tokens.some(token=>token.value===24&&token.isEquationResult));
});
