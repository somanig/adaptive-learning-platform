import type {FlagReader,TutorStore} from "./ports";
import type {TutorLogEntry} from "./types";
interface RateBucket {startedAt:number;count:number}
export class InMemoryTutorStore implements TutorStore {
 private readonly buckets=new Map<string,RateBucket>();private readonly entries:TutorLogEntry[]=[];
 async consumeRateLimit(key:string,nowMs:number,limit:number,windowMs:number):Promise<boolean>{
  const current=this.buckets.get(key);
  if(!current||nowMs-current.startedAt>=windowMs||nowMs<current.startedAt){this.buckets.set(key,{startedAt:nowMs,count:1});return true;}
  if(current.count>=limit)return false;current.count+=1;return true;
 }
 async appendLog(entry:TutorLogEntry):Promise<void>{this.entries.push({...entry});}
 async readLogs():Promise<readonly TutorLogEntry[]>{return this.entries.map(entry=>({...entry}));}
 rateLimitBucketCount():number{return this.buckets.size;}
}
export class InMemoryFlagReader implements FlagReader {
 constructor(private enabled=false){}
 async isEnabled(key:"tutor.enabled"):Promise<boolean>{return key==="tutor.enabled"&&this.enabled;}
 setEnabled(enabled:boolean):void{this.enabled=enabled;}
}
