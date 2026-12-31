const DISTRESS_PATTERNS:readonly RegExp[]=[
 /\b(hurt myself|kill myself|don't want to live|want to die|abuse|hit me|scared at home)\b/i,
];
export interface PreSafetyResult {safeToProceed:boolean;sanitizedText:string;piiRedacted:boolean;distressDetected:boolean;calmMessage?:string}
export function runSafetyPreScreen(rawInput:string):PreSafetyResult {
 if(DISTRESS_PATTERNS.some(pattern=>pattern.test(rawInput)))return {
  safeToProceed:false,sanitizedText:"",piiRedacted:false,distressDetected:true,
  calmMessage:"It sounds like you might be going through a hard time. Please pause maths for now and talk to a trusted adult — like a parent, guardian, or teacher. You do not have to carry that alone.",
 };
 let sanitized=rawInput,redacted=false;
 const patterns:readonly [RegExp,string][]=[
  [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,"[redacted-email]"],
  [/\b[STFGM]\d{7}[A-Z]\b/gi,"[redacted-id]"],
  [/(?:\+65[\s-]?)?\b[689]\d{3}[\s-]?\d{4}\b/g,"[redacted-phone]"],
 ];
 for(const [pattern,replacement] of patterns){pattern.lastIndex=0;if(pattern.test(sanitized)){pattern.lastIndex=0;sanitized=sanitized.replace(pattern,replacement);redacted=true;}}
 return {safeToProceed:true,sanitizedText:sanitized,piiRedacted:redacted,distressDetected:false};
}
