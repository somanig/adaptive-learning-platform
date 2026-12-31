import type { AttemptsReader,LearningCatalog,LearningQuestionReader,MasteryStore } from './ports';
import type { LearningAttempt,LearningQuestion,ObjectiveDefinition,ObjectiveMastery,QuestionPurpose } from './types';
export class InMemoryLearningStore implements AttemptsReader,MasteryStore{
 private attempts=new Map<string,LearningAttempt>();private mastery=new Map<string,ObjectiveMastery>();
 private key(a:string,b:string){return JSON.stringify([a,b]);}
 async appendAttempt(a:LearningAttempt){if(!this.attempts.has(a.id))this.attempts.set(a.id,{...a});}
 async listAttempts(a:string,b:string):Promise<readonly LearningAttempt[]>{return[...this.attempts.values()].filter(x=>x.learnerId===a&&x.objectiveId===b).sort((x,y)=>x.occurredAt.localeCompare(y.occurredAt)).map(x=>({...x}));}
 async getMastery(a:string,b:string){const v=this.mastery.get(this.key(a,b));return v?{...v}:null;}
 async putMastery(m:ObjectiveMastery){this.mastery.set(this.key(m.learnerId,m.objectiveId),{...m});}
}
export class InMemoryLearningCatalog implements LearningCatalog{
 constructor(private objectives:readonly ObjectiveDefinition[]){}
 listObjectives(l:string,p:string){return this.objectives.filter(o=>o.level===l&&o.pathway===p);}
 getObjective(id:string){return this.objectives.find(o=>o.id===id);}
}
export class InMemoryQuestionReader implements LearningQuestionReader{
 constructor(private questions:readonly LearningQuestion[]){}
 async listEligibleQuestions(q:{objectiveId:string;level:string;pathway:string;purpose?:QuestionPurpose}){return this.questions.filter(x=>x.objectiveId===q.objectiveId&&x.level===q.level&&x.pathway===q.pathway&&(!q.purpose||x.purpose===q.purpose));}
 async getQuestion(id:string){return this.questions.find(q=>q.questionId===id)??null;}
}
