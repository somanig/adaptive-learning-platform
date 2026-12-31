import {parseRational,rationalsEqual} from "./rational";
import {extractFractionsFromText,isFractionLiteralPresentInStem} from "./fractionTokens";
import {checkEquivalentRatioLeak} from "./ratioGuard";
import {checkDirectExpressionLeak} from "./expressionGuard";
import {extractNumbersFromText} from "./numberTokens";
import type {HintLevel} from "./types";
export interface LeakCheckResult {leaked:boolean;reason?:string;matchedToken?:string;verdict:"PASS"|"BLOCK"}
export function extractStemNumbers(prompt:string):Set<string>{return new Set(prompt.match(/\b\d+(?:\.\d+)?\b/g)??[])}
function pass():LeakCheckResult{return {leaked:false,verdict:"PASS"}}
function block(reason:string,token:string):LeakCheckResult{return {leaked:true,verdict:"BLOCK",reason,matchedToken:token}}
function checkRatio(hint:string,answer:string):LeakCheckResult|undefined{
 const result=checkEquivalentRatioLeak(hint,answer);return result.leaked?block("Equivalent ratio detected in L0–L3 hint.",result.matchedToken??""):undefined;
}
function checkExpression(hint:string,answer:string):LeakCheckResult|undefined{
 const result=checkDirectExpressionLeak(hint,answer);return result.leaked?block("Direct expression match detected in L0–L3 hint.",result.matchedToken??answer):undefined;
}
function checkFractions(hint:string,answer:string,stem:string):LeakCheckResult|undefined{
 const target=parseRational(answer);if(!target)return undefined;
 for(const token of extractFractionsFromText(hint)){const parsed=parseRational(token);if(!parsed||!rationalsEqual(parsed,target))continue;
  if(!isFractionLiteralPresentInStem(token,stem))return block(token===answer?"Direct fraction answer detected in L0–L3 hint.":"Equivalent fraction value detected in L0–L3 hint.",token);
 }return undefined;
}
function checkNumbers(hint:string,answer:string,stem:string,extra:string[]):LeakCheckResult|undefined{
 const target=parseRational(answer);if(!target)return undefined;const value=target.num/target.den;
 const allowed=extractStemNumbers(stem);for(const item of extra)allowed.add(item.trim());
 for(const token of extractNumbersFromText(hint)){if(Math.abs(token.value-value)>=1e-6)continue;
  if(token.isEquationResult)return block("Computed equation result equals the answer.",token.raw);
  const bare=token.raw.replace(/^(?:SGD|\$)\s*/i,"").replace(/[^\d.]/g,"");if(bare&&allowed.has(bare))continue;
  const word=/^[a-z\s-]+$/i.test(token.raw.trim());
  return block(word?`Number word "${token.raw}" normalizes to the target answer.`:"Direct or equivalent numeric answer detected in L0–L3 hint.",token.raw);
 }return undefined;
}
export function checkHintForAnswerLeak(hintText:string,canonicalAnswer:string,hintLevel:HintLevel,questionStem="",extraAllowedStemNumbers:string[]=[]):LeakCheckResult{
 if(hintLevel>=4)return pass();
 const hint=hintText.trim(),answer=canonicalAnswer.trim();if(!hint||!answer)return pass();
 return checkRatio(hint,answer)??checkExpression(hint,answer)??checkFractions(hint,answer,questionStem)??checkNumbers(hint,answer,questionStem,extraAllowedStemNumbers)??pass();
}
