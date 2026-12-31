import {gcd} from "./rational";
export interface RatioLeak {leaked:boolean;matchedToken?:string}
export function checkEquivalentRatioLeak(hintText:string,canonicalAnswer:string):RatioLeak{
 const canonical=canonicalAnswer.match(/^(\d+)\s*:\s*(\d+)$/);if(!canonical)return {leaked:false};
 const ca=Number(canonical[1]),cb=Number(canonical[2]),cg=gcd(ca,cb);
 const pattern=/\b(\d+)\s*:\s*(\d+)\b/g;let match:RegExpExecArray|null;
 while((match=pattern.exec(hintText))!==null){const a=Number(match[1]),b=Number(match[2]),g=gcd(a,b);
  if(a/g===ca/cg&&b/g===cb/cg)return {leaked:true,matchedToken:match[0]};
 }return {leaked:false};
}
