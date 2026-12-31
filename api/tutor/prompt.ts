import {sanitizePromptText} from "./privacy";
import type {TutorContext,TutorPrompt,TutorProviderRequest} from "./types";
export interface BuiltPrompt {prompt:TutorPrompt;piiRedacted:boolean}
export const TUTOR_SYSTEM_PROMPT="Calm SG Primary Math tutor. Never reveal final answer in L0-L3. Give hints before answers. Never ask for personal information.";
export function buildTutorPrompt(context:TutorContext,hintText:string):BuiltPrompt {
 const question=sanitizePromptText(context.prompt),hint=sanitizePromptText(hintText);
 const payload={instruction:"Give one calm, age-appropriate maths hint.",question:question.text,
  hintLevel:context.hintLevel,fallbackHint:hint.text,lessonHint:hint.text,
  constraints:["Do not state the final answer.","Do not ask for personal information.","Use the current hint level only."]};
 return {prompt:{system:TUTOR_SYSTEM_PROMPT,user:JSON.stringify(payload),hintLevel:context.hintLevel},piiRedacted:question.redacted||hint.redacted};
}
export function buildProviderRequest(correlationId:string,context:TutorContext,hintText:string):{request:TutorProviderRequest;piiRedacted:boolean} {
 const built=buildTutorPrompt(context,hintText);
 return {request:{correlationId,systemPrompt:built.prompt.system,userPayload:built.prompt.user,expectedSchemaId:"TutorHintV1",maxOutputTokens:200,timeoutMs:8000},piiRedacted:built.piiRedacted};
}
