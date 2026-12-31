import type {TutorContext} from "./types";
export interface SafetyGateResult {safeToProceed:boolean;message?:string;distressDetected:boolean}
export function runSafetyGate(context:Pick<TutorContext,"safetyConcern">):SafetyGateResult {
 if(context.safetyConcern===true)return {safeToProceed:false,distressDetected:true,
  message:"It sounds like you might be going through a hard time. Please pause maths for now and talk to a trusted adult — like a parent, guardian, or teacher. You do not have to carry that alone."};
 return {safeToProceed:true,distressDetected:false};
}
