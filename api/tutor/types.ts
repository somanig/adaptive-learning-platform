export type HintLevel = 0 | 1 | 2 | 3 | 4;
export type TutorOutcome = "delivered" | "fallback" | "refused" | "blocked_answer_leak" | "blocked_safety" | "rate_limited" | "provider_error";
export interface EvaluatorContext { canonicalAnswer: string; stemAllowedNumbers?: string[] }
export interface TutorContext {
 taskVersionId:string; prompt:string; hintLevel:HintLevel; hintLadder:Partial<Record<HintLevel,string>>;
 canonicalAnswer:string; stemAllowedNumbers?:string[]; evaluator?:EvaluatorContext; safetyConcern?:boolean;
 rateLimitKey:string; curriculumVersion?:string; recommendationId?:string; recommendationRuleId?:string;
}
export interface TutorPrompt { system:string; user:string; hintLevel:HintLevel }
export interface TutorProviderRequest {
 correlationId:string; systemPrompt:string; userPayload:string; expectedSchemaId:"TutorHintV1";
 maxOutputTokens:number; timeoutMs:number; signal?:AbortSignal;
}
export interface TutorProviderResponse {
 status:"OK"|"TIMEOUT"|"RATE_LIMITED"|"PROVIDER_ERROR"|"SCHEMA_INVALID"|"CANCELLED";
 providerId:string; modelVersion:string; rawText?:string; parsedJson?:{text:string;hintLevel:HintLevel};
 usage?:{inputTokens:number;outputTokens:number}; latencyMs:number; errorCode?:string;
}
export interface TutorLogEntry {
 exchangeId:string; at:string; outcome:TutorOutcome; hintLevel:HintLevel; providerId:string; modelVersion:string;
 piiRedacted:boolean; answerLeakBlocked:boolean; latencyMs:number;
}
export interface TutorProvenance {
 schemaVersion:"2.0.0"; requestId:string; correlationId:string; idempotencyKey:string; timestampUtc:string;
 status:"DELIVERED"|"FALLBACK_USED"|"BLOCKED_SAFETY"|"BLOCKED_ANSWER_LEAK"; curriculumVersion:string;
 taskVersionId:string; hintLevel:HintLevel; providerId:string; modelVersion:string; promptVersion:string;
 fallbackUsed:boolean; validationOutcome:"PASS_NO_ANSWER_LEAK"|"ANSWER_LEAK_BLOCKED"|"SAFETY_DISTRESS_ESCALATED"|"PII_REDACTED_PASS"|"STATIC_FALLBACK";
 recommendationId?:string; recommendationRuleId?:string;
}
export interface TutorHintResult {hintLevel:HintLevel;hintText:string;wasBlocked:boolean;wasFallback:boolean;provenance:TutorProvenance}
export interface TutorResult extends TutorHintResult {
 ok:boolean;outcome:TutorOutcome;text:string;blocked:boolean;fallback:boolean;exchangeId:string;
}
