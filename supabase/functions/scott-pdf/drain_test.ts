import {drainPdf} from './drain.ts';
for (const mode of ['fast','slow','empty','paused','unknown','retry','done','single','race']){
  Deno.test('PDF continuation '+mode,async()=>{
    let claims=0,done=0,t=0;
    const claim=async()=>{
      claims++;
      return {jobs:mode==='empty'||mode==='paused'||(mode==='race'&&claims===2)?[]:
        [{id:String(claims),lease_token:'lease'+claims,handler:'document_render'}],paused:mode==='paused'};
    };
    try {
      await drainPdf(claim,async job=>{
        if(job.lease_token!=='lease'+(done+1))throw Error('stale');
        done++; t+=mode==='slow'?4100:1700;
        if(mode==='unknown')throw Error('lost finish');
        return {state:mode==='done'?'ready':'pending',completed_parts:mode==='retry'?undefined:done};
      },()=>t,mode!=='single');
      if(mode==='unknown')throw Error('lost finish not propagated');
    }catch(e){if(!(e instanceof Error && e.message==='lost finish'))throw e}
    if(claims!==(mode==='fast'||mode==='race'?2:1)||done!==(mode==='fast'?2:mode==='empty'||mode==='paused'?0:1))throw Error('wrong claim count');
  });
}
