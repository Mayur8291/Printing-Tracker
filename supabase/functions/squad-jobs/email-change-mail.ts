/** Inactive candidate: not registered as a job handler. The server-side prepare
 * RPC must atomically validate job, actor, generation and lease and durably mark
 * this exact attempt inflight before returning a ciphertext. It must return held
 * for an already inflight, uncertain or otherwise unreconciled attempt. */
import type {accountCrypto} from '../_shared/squad-account-crypto.ts';
type Message={state:'dispatch';job_id:string;lease_id:string;flow_id:string;attempt_id:string;email:string;ciphertext:string}|{state:'held'};
type Deps={crypto:ReturnType<typeof accountCrypto>;
 prepare:(jobId:string,leaseId:string)=>Promise<Message>;
 finish:(jobId:string,leaseId:string,attemptId:string,outcome:'accepted'|'uncertain')=>Promise<{state:'accepted'|'uncertain'}>;
 /** Must use the existing configured proofMailer, including staging allowlist. */
 send:(flowId:string,email:string,purpose:'email_change',code:string)=>Promise<void>};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const email=/^[^\s\x00-\x1f\x7f<>;,"@]+@[^\s\x00-\x1f\x7f<>;,"@]+\.[^\s\x00-\x1f\x7f<>;,"@]+$/;
export async function emailChangeMail(deps:Deps,jobId:string,leaseId:string):Promise<'accepted'|'held'|'unknown'>{
 if(!uuid.test(jobId)||!uuid.test(leaseId))return 'unknown';
 try{
  const message=await deps.prepare(jobId,leaseId);
  if(!message||typeof message!=='object')return 'unknown';
  if(message.state==='held')return 'held';
  if(message.state!=='dispatch'||message.job_id!==jobId||message.lease_id!==leaseId||!uuid.test(message.flow_id)||!uuid.test(message.attempt_id)||typeof message.email!=='string'||message.email.length>254||!email.test(message.email)||message.email!==message.email.trim().toLowerCase()||typeof message.ciphertext!=='string'||message.ciphertext.length>256)return 'unknown';
  let outcome:'accepted'|'uncertain'='uncertain';
  try{const code=await deps.crypto.open(message.flow_id,message.email,message.ciphertext);await deps.send(message.flow_id,message.email,'email_change',code);outcome='accepted'}catch{/* A provider error cannot prove no delivery. */}
  const receipt=await deps.finish(jobId,leaseId,message.attempt_id,outcome);
  return receipt?.state===outcome?(outcome==='accepted'?'accepted':'held'):'unknown';
 }catch{return 'unknown'}
}
