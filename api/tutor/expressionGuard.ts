const SIMPLE_NUMERIC_ANSWER=/^(?:SGD|\$)?\s*\d+(?:\.\d+)?\s*(?:cm²|m²|cm|m|ml|l|kg|g|°|%|\s+stickers|\s+buns|\s+marbles|\s+pens|\s+boys|\s+girls)?$/i;
export interface ExpressionLeak {leaked:boolean;matchedToken?:string}
export function checkDirectExpressionLeak(hintText:string,canonicalAnswer:string):ExpressionLeak{
 if(!/[a-zA-Z]/.test(canonicalAnswer)||SIMPLE_NUMERIC_ANSWER.test(canonicalAnswer))return {leaked:false};
 const compactAnswer=canonicalAnswer.replace(/\s+/g,"").toLowerCase();
 const compactHint=hintText.replace(/\s+/g,"").toLowerCase();
 return compactAnswer.length>=2&&compactHint.includes(compactAnswer)?{leaked:true,matchedToken:canonicalAnswer}:{leaked:false};
}
