import {checkHintForAnswerLeak} from "./leakGuard";
import type {TutorContext} from "./types";
export interface OutputFilterResult {accepted:boolean;text:string;reason:"accepted"|"empty"|"too_long"|"unsafe_markup"|"answer_leak"}
export const MAX_OUTPUT_CHARACTERS=1200;
const UNSAFE_MARKUP=/<\/?(?:script|iframe|object|embed)\b|javascript:/i;
export function filterTutorOutput(candidate:string,context:TutorContext):OutputFilterResult{
 const text=candidate.trim();if(!text)return {accepted:false,text:"",reason:"empty"};
 if(text.length>MAX_OUTPUT_CHARACTERS)return {accepted:false,text:"",reason:"too_long"};
 if(UNSAFE_MARKUP.test(text))return {accepted:false,text:"",reason:"unsafe_markup"};
 const leak=checkHintForAnswerLeak(text,context.evaluator?.canonicalAnswer??context.canonicalAnswer,context.hintLevel,
  context.prompt,context.evaluator?.stemAllowedNumbers??context.stemAllowedNumbers??[]);
 if(leak.leaked)return {accepted:false,text:"",reason:"answer_leak"};
 return {accepted:true,text,reason:"accepted"};
}
