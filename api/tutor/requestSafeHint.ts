import type {TutorProvider} from "./ports";
import {MockTutorProvider} from "./mockProvider";
import {createTutorService,type TutorDependencies} from "./ask";
import {InMemoryFlagReader,InMemoryTutorStore} from "./memory";
import type {HintLevel,TutorContext,TutorHintResult} from "./types";
export interface RequestSafeHintParams {
 context:TutorContext;hintLevel:HintLevel;adapter?:TutorProvider;
 dependencies?:Omit<TutorDependencies,"provider">;curriculumVersion?:string;recommendationId?:string;recommendationRuleId?:string;
}
export async function requestSafeHint(params:RequestSafeHintParams):Promise<TutorHintResult>{
 const context:TutorContext={...params.context,hintLevel:params.hintLevel,
  curriculumVersion:params.curriculumVersion??params.context.curriculumVersion,
  recommendationId:params.recommendationId??params.context.recommendationId,
  recommendationRuleId:params.recommendationRuleId??params.context.recommendationRuleId};
 const defaults:TutorDependencies={flags:new InMemoryFlagReader(false),store:new InMemoryTutorStore(),provider:params.adapter??new MockTutorProvider()};
 const dependencies=params.dependencies?{...defaults,...params.dependencies,provider:params.adapter??defaults.provider}:defaults;
 const result=await createTutorService(dependencies).ask(context);
 return {hintLevel:result.hintLevel,hintText:result.hintText,wasBlocked:result.wasBlocked,wasFallback:result.wasFallback,provenance:result.provenance};
}
