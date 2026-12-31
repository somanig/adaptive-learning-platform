export const FRACTION_WORD_MAP:Readonly<Record<string,string>>={
 half:"1/2","one half":"1/2","one-half":"1/2",quarter:"1/4","one quarter":"1/4",
 "three quarters":"3/4","three-quarters":"3/4","one third":"1/3","two thirds":"2/3",
 "one fifth":"1/5","two fifths":"2/5","three fifths":"3/5","four fifths":"4/5",
};
export function extractFractionsFromText(text:string):string[]{
 const out:string[]=[];const numeric=/\b(\d+)\s*\/\s*(\d+)\b/g;let match:RegExpExecArray|null;
 while((match=numeric.exec(text))!==null)out.push(`${match[1]}/${match[2]}`);
 const lower=text.toLowerCase();
 for(const [phrase,value] of Object.entries(FRACTION_WORD_MAP)){
  const pattern=new RegExp(`\\b${phrase.replace(/-/g,"[\\s-]")}\\b`,"i");if(pattern.test(lower))out.push(value);
 }
 return out;
}
export function isFractionLiteralPresentInStem(fraction:string,stem:string):boolean{
 return new RegExp(`\\b${fraction.replace("/","\\s*/\\s*")}\\b`).test(stem);
}
