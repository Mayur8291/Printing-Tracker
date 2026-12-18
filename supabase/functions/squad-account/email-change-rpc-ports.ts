/** Inactive candidate for reviewed canto_api wrappers. No service key or raw
 * database client is returned; the supplied RPC transport owns credentials. */
import type {EmailChangeProofBinding} from '../_shared/squad-email-change-proof.ts';
import type {composeEmailChangeCandidate} from './email-change-runtime.ts';
export type EmailChangeRpc=(authorization:string,name:string,args:Record<string,unknown>,privileged?:boolean)=>Promise<unknown>;
type VerifiedIdentity={authId:string;sessionId:string;expiresAt:number};
type Verify=(authorization:string)=>Promise<VerifiedIdentity|null>;
type CandidateOptions=Parameters<typeof composeEmailChangeCandidate>[0];
const uint=/^(?:0|[1-9][0-9]{0,18})$/,positive=/^[1-9][0-9]{0,18}$/;
function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('email_change_unavailable');return value as Record<string,unknown>}
/** Supplied verify function must validate the original signed JWT, not decode
 * untrusted claims. The caller-scoped v1_me independently requires a live session. */
export function emailChangeRpcPorts(rpc:EmailChangeRpc,verify:Verify):{broker:CandidateOptions['broker'];completion:CandidateOptions['completion']}{
 return {
  broker:{
   authorize:(authorization,flow,destination,version)=>rpc(authorization,'squad_email_change_authorize',{p_flow_id:flow,p_destination:destination,p_expected_version:version}),
   consume:(grant,binding,tag,cipher)=>rpc('','squad_email_change_consume',{p_grant:grant,p_flow_id:binding.requestId,p_tag:tag,p_cipher:cipher},true),
  },
  completion:{
   async currentActor(authorization){
    const identity=await verify(authorization);if(!identity)throw Error('email_change_unavailable');
    const me=object(await rpc(authorization,'v1_me',{})),state=object(me.write_state);
    if(me.auth_id!==identity.authId||me.role!==3||typeof me.id!=='string'||!positive.test(me.id)||typeof me.version!=='string'||typeof state.generation!=='string'||!uint.test(state.generation)||!me.version.startsWith(state.generation+':')||!/^\d{1,19}:\d{1,19}$/.test(me.version)||state.allowed!==true||typeof me.email!=='string')throw Error('email_change_unavailable');
    // The private context canonicalizes existing source email in the same way.
    const email=me.email.replace(/^ +| +$/g,'').toLowerCase();
    if(email.length>254||!/^[\x21-\x7e]+$/.test(email)||!/^[^\s\x00-\x1f\x7f<>;,"@]+@[^\s\x00-\x1f\x7f<>;,"@]+\.[^\s\x00-\x1f\x7f<>;,"@]+$/.test(email))throw Error('email_change_unavailable');
    return {authId:identity.authId,sessionId:identity.sessionId,customerId:me.id,role:3,version:me.version,generation:state.generation,email};
   },
   async loadBinding(authorization,flow){return await rpc(authorization,'squad_email_change_binding',{p_flow_id:flow}) as EmailChangeProofBinding},
   async prepareProof(authorization,binding,key,tag){return await rpc(authorization,'squad_email_change_prepare',{p_flow_id:binding.requestId,p_request_key:key,p_tag:tag}) as Awaited<ReturnType<CandidateOptions['completion']['prepareProof']>>},
   async dispatch(authorization,binding,key,attempt){return await rpc(authorization,'squad_email_change_dispatch',{p_flow_id:binding.requestId,p_request_key:key,p_attempt_id:attempt}) as 'dispatch'|'already_dispatched'},
   async receipt(subject,session,flow,key){return await rpc('','squad_email_change_receipt',{p_subject:subject,p_session:session,p_flow_id:flow,p_request_key:key},true) as 'committed'|'unknown'},
  },
 };
}
