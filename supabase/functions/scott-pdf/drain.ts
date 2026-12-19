import {consume,type Job} from '../_shared/scott-worker.ts';

// Always re-enter the normal queue so other documents and sign-in mail keep priority.
export async function drainPdf(
  claim:()=>Promise<{jobs:Job[];paused?:boolean}>,
  render:(job:Job)=>Promise<{state:string;completed_parts?:number}>,
  clock=()=>performance.now(), enabled=true
){
  const started=clock();
  let advanced=false;
  const first=await consume(claim,'document_render',async job=>{
    const result=await render(job);
    advanced=result.state==='pending' && Number(result.completed_parts)>0;
    return result;
  },1);
  if(!enabled || !advanced || clock()-started>=4000)return first;
  const next=await consume(claim,'document_render',render,1);
  return {processed:first.processed+next.processed};
}
