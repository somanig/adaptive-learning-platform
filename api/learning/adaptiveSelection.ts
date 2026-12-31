import type { LearningAttempt } from './types';
import { clampDifficulty } from './policy';
/** Prototype-compatible 1–10 calibration. Skips are not scored evidence. */
export function chooseAdaptiveDifficulty(history:readonly Pick<LearningAttempt,'outcome'|'difficulty'>[],fallbackDifficulty=1):number{
 const scored=history.filter(a=>(a.outcome==='correct'||a.outcome==='incorrect')&&Number.isFinite(a.difficulty)&&a.difficulty>=1&&a.difficulty<=10).slice(0,5);
 const current=clampDifficulty(scored[0]?.difficulty??fallbackDifficulty);
 if(scored.length<3)return current;
 const rate=scored.filter(a=>a.outcome==='correct').length/scored.length;
 if(rate>=.8)return clampDifficulty(current+1);
 if(rate<=.4)return clampDifficulty(current-1);
 return current;
}
