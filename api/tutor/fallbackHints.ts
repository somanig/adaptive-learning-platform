import type {HintLevel} from "./types";
export const SAFE_FALLBACK_HINTS:Readonly<Record<HintLevel,string>>={
 0:"Read the question slowly and underline the key quantity it asks you to find.",
 1:"Think about the visual model we explored in this lesson — equal parts stay consistent.",
 2:"Write down what you already know first, then plan the single next step before calculating.",
 3:"Set up the relationship using a blank box for the unknown value, then work through the step calmly.",
 4:"Review the worked example earlier in this lesson to see a parallel problem solved step by step.",
};
export function fallbackHint(level:HintLevel):string{return SAFE_FALLBACK_HINTS[level]}
export function selectHintLadderText(ladder:Partial<Record<HintLevel,string>>,level:HintLevel):{text:string;fallbackUsed:boolean}{
 const candidate=ladder[level]?.trim();return candidate?{text:candidate,fallbackUsed:false}:{text:fallbackHint(level),fallbackUsed:true};
}
