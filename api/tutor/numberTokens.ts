export interface NumberToken {raw:string;value:number;isEquationResult?:boolean}
export const NUMBER_WORD_MAP:Readonly<Record<string,number>>={
 zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,
 thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,
 forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,hundred:100,
};
const EQUATION=/(\d+(?:\.\d+)?)\s*([+\-−×*÷/])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)/g;
const COMPOUND=/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi;
const WORD=/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi;
const NUMERIC=/(?:SGD|\$)?\b(\d+(?:\.\d+)?)\b(?:\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%))?/gi;
export function extractEquationResults(text:string):NumberToken[]{
 const results:NumberToken[]=[];EQUATION.lastIndex=0;let match:RegExpExecArray|null;
 while((match=EQUATION.exec(text))!==null){const a=Number(match[1]),op=match[2],b=Number(match[3]),rhs=Number(match[4]);let computed=Number.NaN;
  if(op==="+")computed=a+b;else if(op==="-"||op==="−")computed=a-b;else if(op==="×"||op==="*")computed=a*b;else if((op==="÷"||op==="/")&&b!==0)computed=a/b;
  if(Number.isFinite(rhs))results.push({raw:match[0],value:rhs,isEquationResult:true});
  if(Number.isFinite(computed)&&Math.abs(computed-rhs)<1e-6)results.push({raw:`${a} ${op} ${b}`,value:computed,isEquationResult:true});
 }return results;
}
export function extractCompoundNumberWords(text:string):NumberToken[]{
 const results:NumberToken[]=[];COMPOUND.lastIndex=0;let match:RegExpExecArray|null;
 while((match=COMPOUND.exec(text))!==null)results.push({raw:match[0],value:(NUMBER_WORD_MAP[match[1].toLowerCase()]??0)+(NUMBER_WORD_MAP[match[2].toLowerCase()]??0)});
 return results;
}
export function extractSingleNumberWords(text:string):NumberToken[]{
 const rest=text.replace(COMPOUND," ");const results:NumberToken[]=[];WORD.lastIndex=0;let match:RegExpExecArray|null;
 while((match=WORD.exec(rest))!==null){const word=match[1].toLowerCase();if(word in NUMBER_WORD_MAP)results.push({raw:match[0],value:NUMBER_WORD_MAP[word]});}
 return results;
}
export function extractNumericLiterals(text:string):NumberToken[]{
 const safe=text.replace(/\d+\s*\/\s*\d+/g," ");const results:NumberToken[]=[];NUMERIC.lastIndex=0;let match:RegExpExecArray|null;
 while((match=NUMERIC.exec(safe))!==null){const raw=match[0].trim(),value=Number(match[1]);if(!Number.isFinite(value))continue;if(raw.endsWith("%"))results.push({raw,value:value/100});results.push({raw,value});}
 return results;
}
export function extractNumbersFromText(text:string):NumberToken[]{
 return [...extractEquationResults(text),...extractCompoundNumberWords(text),...extractSingleNumberWords(text),...extractNumericLiterals(text)];
}
