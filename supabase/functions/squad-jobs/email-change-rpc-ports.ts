/** Inactive worker port; only a server-owned service RPC transport may be used. */
import type {composeEmailChangeMailCandidate} from './email-change-runtime.ts';
export type EmailChangeMailRpc=(name:string,args:Record<string,unknown>)=>Promise<unknown>;
type Ports=Parameters<typeof composeEmailChangeMailCandidate>[0]['ports'];
export function emailChangeMailRpcPorts(rpc:EmailChangeMailRpc):Ports{return {
 async prepare(jobId,leaseId){return await rpc('squad_email_change_mail_prepare',{p_job_id:jobId,p_lease_id:leaseId}) as Awaited<ReturnType<Ports['prepare']>>},
 async finish(jobId,leaseId,attemptId,outcome){return await rpc('squad_email_change_mail_finish',{p_job_id:jobId,p_lease_id:leaseId,p_attempt_id:attemptId,p_outcome:outcome}) as Awaited<ReturnType<Ports['finish']>>},
}}
