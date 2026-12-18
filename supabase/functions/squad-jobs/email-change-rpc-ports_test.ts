import {emailChangeMailRpcPorts} from './email-change-rpc-ports.ts';
Deno.test('mail ports send only exact leased job identifiers to service transport',async()=>{
 const calls:Array<unknown[]>=[],ports=emailChangeMailRpcPorts(async(...args)=>{calls.push(args);return {state:'held'}});
 await ports.prepare('job','lease');await ports.finish('job','lease','attempt','uncertain');
 if(JSON.stringify(calls)!==JSON.stringify([['squad_email_change_mail_prepare',{p_job_id:'job',p_lease_id:'lease'}],['squad_email_change_mail_finish',{p_job_id:'job',p_lease_id:'lease',p_attempt_id:'attempt',p_outcome:'uncertain'}]]))throw Error('unexpected RPC');
});
