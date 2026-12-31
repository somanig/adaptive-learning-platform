export interface SanitizedText {text:string;redacted:boolean}
const EMAIL=/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const SG_ID=/\b[STFGM]\d{7}[A-Z]\b/gi;
const SG_PHONE=/(?:\+65[\s-]?)?\b[689]\d{3}[\s-]?\d{4}\b/g;
const LONG_ID=/\b\d{10,}\b/g;
export function sanitizePromptText(input:string):SanitizedText {
 let text=input,redacted=false;
 const patterns:readonly [RegExp,string][]=[[EMAIL,"[redacted-email]"],[SG_ID,"[redacted-id]"],[SG_PHONE,"[redacted-phone]"],[LONG_ID,"[redacted-number]"]];
 for(const [pattern,replacement] of patterns){pattern.lastIndex=0;if(pattern.test(text)){pattern.lastIndex=0;text=text.replace(pattern,replacement);redacted=true;}}
 return {text,redacted};
}
export function isValidPromptText(value:string):boolean{return typeof value==="string"&&value.trim().length>0&&value.length<=4000}
