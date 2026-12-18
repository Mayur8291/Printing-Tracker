/** LOCAL CANDIDATE ONLY. Not registered as an Edge route and not deployable.
 * The adapters must implement the documented transactional boundaries and
 * trusted JWT verification; mocks do not establish those properties. */
import {emailChangeProof, type EmailChangeProofBinding} from '../_shared/squad-email-change-proof.ts';
import {validateUser, type AuthAdmin} from '../_shared/squad-auth.ts';

type Actor={authId:string;sessionId:string;customerId:string;role:number;version:string;generation:string;email:string};
type Attempt={attempt:string;state:'prepared'|'inflight';replayed:boolean};
type Dependencies={
 /** Exact original token signature, issuer, audience and expiry verified; SQL receipt binds revoked original session. */
 receipt:(authorization:string,flow:string,key:string)=>Promise<'committed'|'unknown'>;
 /** Existing caller-authenticated actor/session bridge; rejects revoked, non-Customer or mirror state. */
 currentActor:(authorization:string)=>Promise<Actor>;
 /** Server-owned immutable binding. Never accept destination or identity from request JSON. */
 loadBinding:(authorization:string,flow:string)=>Promise<EmailChangeProofBinding>;
 proof:ReturnType<typeof emailChangeProof>;
 /** Check/count proof and create/replay the exact durable attempt atomically. */
 prepareProof:(authorization:string,binding:EmailChangeProofBinding,key:string,tag:string)=>Promise<Attempt|{state:'invalid'|'unavailable'}>;
 dispatch:(authorization:string,binding:EmailChangeProofBinding,key:string,attempt:string)=>Promise<'dispatch'|'already_dispatched'>;
 /** Server-only provider adapter. Must update exactly the existing Auth ID, never create one. */
 updateAuth:(binding:EmailChangeProofBinding,attempt:string)=>Promise<void>;
 now:()=>number;
};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const validId=(x:unknown):x is string=>typeof x==='string'&&uuid.test(x);
function actorMatches(a:Actor,b:EmailChangeProofBinding,flow:string){
 return a?.role===3&&validId(a.authId)&&validId(a.sessionId)&&a.authId===b.authId&&a.sessionId===b.sessionId&&a.customerId===b.customerId&&a.version===b.personVersion&&a.generation===b.generation&&a.email===b.oldEmail&&b.requestId===flow;
}
/** No network response, timeout or provider acknowledgment itself implies commit. */
export async function verifiedCompletion(deps:Dependencies,authorization:string,input:unknown):Promise<{state:'committed'|'invalid'|'unknown'}>{
 try{
  if(typeof authorization!=='string'||authorization.length<8||authorization.length>16391||!authorization.startsWith('Bearer ')||!input||typeof input!=='object'||Array.isArray(input))return {state:'unknown'};
  const raw=input as Record<string,unknown>;
  if(Object.keys(raw).sort().join(',')!=='code,flow_id,request_key'||!validId(raw.flow_id)||!validId(raw.request_key)||typeof raw.code!=='string'||!/^\d{8}$/.test(raw.code))return {state:'unknown'};
  const flow=raw.flow_id,key=raw.request_key;
  // Lost responses are resolved before needing a still-live original session.
  if(await deps.receipt(authorization,flow,key)==='committed')return {state:'committed'};
  const actor=await deps.currentActor(authorization),binding=await deps.loadBinding(authorization,flow);
  if(!actorMatches(actor,binding,flow))return {state:'unknown'};
  const tag=await deps.proof.sign(binding,raw.code,deps.now());
  const attempt=await deps.prepareProof(authorization,binding,key,tag);
  if(attempt?.state==='invalid')return {state:'invalid'};
  if(attempt?.state==='unavailable')return {state:'unknown'};
  if(!attempt||!('attempt' in attempt)||!validId(attempt.attempt)||!['prepared','inflight'].includes(attempt.state)||typeof attempt.replayed!=='boolean')return {state:'unknown'};
  const dispatch=await deps.dispatch(authorization,binding,key,attempt.attempt);
  if(dispatch==='dispatch'){
   // A thrown/lost provider response cannot trigger another update; the durable
   // inflight attempt is reconciled by the separately verified receipt.
   try{await deps.updateAuth(binding,attempt.attempt)}catch{/* unknown provider outcome */}
  }else if(dispatch!=='already_dispatched')return {state:'unknown'};
  return {state:await deps.receipt(authorization,flow,key)==='committed'?'committed':'unknown'};
 }catch{return {state:'unknown'};}
}

/** Local candidate using the existing server-only GoTrue admin adapter. A
 * response is never a commit proof; the transactional receipt remains required. */
export function exactAuthUpdate(auth:AuthAdmin,now:()=>number){
 return async(binding:EmailChangeProofBinding,attempt:string)=>{
  const user=await auth.get(binding.authId);
  if(!user||!validId(attempt)||!user.email_confirmed_at||!user.app_metadata||typeof user.app_metadata!=='object'||Array.isArray(user.app_metadata))throw Error('provider_unavailable');
  if(user.banned_until&&(!Number.isFinite(Date.parse(user.banned_until))||Date.parse(user.banned_until)>now()))throw Error('provider_unavailable');
  validateUser(user,{auth_user_id:binding.authId,email:binding.oldEmail,legacy_user_id:binding.customerId});
  const metadata={...user.app_metadata,squad_email_flow:binding.requestId,squad_email_attempt:attempt};
  const updated=await auth.update(binding.authId,{email:binding.newEmail,email_confirm:true,app_metadata:metadata});
  validateUser(updated,{auth_user_id:binding.authId,email:binding.newEmail,legacy_user_id:binding.customerId});
  if(!updated.email_confirmed_at||updated.app_metadata?.squad_email_flow!==binding.requestId||updated.app_metadata?.squad_email_attempt!==attempt)throw Error('provider_unavailable');
 };
}
