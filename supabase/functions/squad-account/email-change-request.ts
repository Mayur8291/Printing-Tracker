/** Undeployed test candidate. reserve and queue must be authenticated, durable,
 * private RPCs implementing the reviewed ownership and recent-password fence. */
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import {emailChangeProof,type EmailChangeProofBinding} from '../_shared/squad-email-change-proof.ts';
type Deps={crypto:ReturnType<typeof accountCrypto>;proof:ReturnType<typeof emailChangeProof>;now:()=>number;
 reserve:(authorization:string,flow:string,destination:string,version:string)=>Promise<{binding:EmailChangeProofBinding;state:'reserved'}|{state:'queued'}>;
 queue:(authorization:string,binding:EmailChangeProofBinding,tag:string,cipher:string)=>Promise<'queued'>};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const email=/^[^\s\x00-\x1f\x7f<>;,"@]+@[^\s\x00-\x1f\x7f<>;,"@]+\.[^\s\x00-\x1f\x7f<>;,"@]+$/;
export async function verifiedRequest(deps:Deps,authorization:string,input:unknown):Promise<{state:'queued'|'unknown'}>{
 try{
  if(typeof authorization!=='string'||!authorization.startsWith('Bearer ')||authorization.length>16391||!input||typeof input!=='object'||Array.isArray(input))return {state:'unknown'};
  const v=input as Record<string,unknown>;
  if(Object.keys(v).sort().join(',')!=='destination,expected_version,flow_id'||typeof v.flow_id!=='string'||!uuid.test(v.flow_id)||typeof v.destination!=='string'||v.destination.length>254||!/^[\x21-\x7e]+$/.test(v.destination)||!email.test(v.destination)||v.destination!==v.destination.trim().toLowerCase()||typeof v.expected_version!=='string'||!/^(0|[1-9]\d{0,18}):(0|[1-9]\d{0,18})$/.test(v.expected_version))return {state:'unknown'};
  const r=await deps.reserve(authorization,v.flow_id,v.destination,v.expected_version);
  if(!r||!['reserved','queued'].includes(r.state))return {state:'unknown'};
  // Only the authenticated broker may report queued: it has already checked
  // the exact prior flow, actor, original session and payload.
  if(r.state==='queued')return {state:'queued'};
  if(!r.binding||r.binding.requestId!==v.flow_id||r.binding.newEmail!==v.destination||r.binding.personVersion!==v.expected_version)return {state:'unknown'};
  const code=deps.crypto.code();
  const [tag,cipher]=await Promise.all([deps.proof.sign(r.binding,code,deps.now()),deps.crypto.seal(v.flow_id,v.destination,code)]);
  return {state:await deps.queue(authorization,r.binding,tag,cipher)==='queued'?'queued':'unknown'};
 }catch{return {state:'unknown'}}
}
