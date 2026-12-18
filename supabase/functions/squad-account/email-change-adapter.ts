/** Inactive composition only. The deployed factory must not instantiate this
 * until real broker RPCs, verified receipt transport and mail policy exist. */
import {verifiedRequest} from './email-change-request.ts';
import {verifiedCompletion} from './email-change-completion.ts';
import type {EmailChangeProofBinding} from '../_shared/squad-email-change-proof.ts';
type RequestDeps=Parameters<typeof verifiedRequest>[0];
type CompletionDeps=Parameters<typeof verifiedCompletion>[0];
type Broker={
 /** Authenticated caller JWT must reach the self-only authorization RPC. */
 authorize(authorization:string,flow:string,destination:string,version:string):Promise<unknown>;
 /** Server credential only; grant and binding originate from authorize. */
 consume(grant:string,binding:EmailChangeProofBinding,tag:string,cipher:string):Promise<unknown>;
};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function createInactiveEmailChangeAdapter(config:{broker:Broker;crypto:RequestDeps['crypto'];proof:RequestDeps['proof'];now:()=>number;completion:CompletionDeps;
 /** Signature, issuer, audience and expiry verified for receipt reconciliation. */
 receiptIdentity:(authorization:string)=>Promise<{authId:string;sessionId:string;expiresAt:number}|null>}){
 return {
  async request(authorization:string,input:Record<string,unknown>){
   // Do not reserve or send a proof when the original token cannot later be
   // independently verified for the exact committed receipt after revocation.
   let identity:Awaited<ReturnType<typeof config.receiptIdentity>>;
   try{identity=await config.receiptIdentity(authorization)}catch{return {state:'unknown' as const}}
   if(!identity||!uuid.test(identity.authId)||!uuid.test(identity.sessionId)||!Number.isSafeInteger(identity.expiresAt)||identity.expiresAt<=Math.floor(config.now()/1000))return {state:'unknown' as const};
   // Grant is scoped to this invocation; concurrent requests cannot exchange it.
   let grant:string|undefined;let authorizedBinding:EmailChangeProofBinding|undefined;
   return await verifiedRequest({crypto:config.crypto,proof:config.proof,now:config.now,
    async reserve(auth,flow,destination,version){
     const raw=await config.broker.authorize(auth,flow,destination,version);
     if(identity.expiresAt<=Math.floor(config.now()/1000))throw Error('broker unavailable');
     if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('broker unavailable');
     const result=raw as Record<string,unknown>;
     if(result.state==='queued'&&Object.keys(result).sort().join(',')==='state')return {state:'queued' as const};
     if(result.state!=='reserved'||Object.keys(result).sort().join(',')!=='binding,grant,state'||typeof result.grant!=='string'||!uuid.test(result.grant)||!result.binding||typeof result.binding!=='object'||Array.isArray(result.binding))throw Error('broker unavailable');
     grant=result.grant;authorizedBinding=result.binding as EmailChangeProofBinding;
     if(authorizedBinding.authId!==identity.authId||authorizedBinding.sessionId!==identity.sessionId||identity.expiresAt<=Math.floor(config.now()/1000))throw Error('broker unavailable');
     return {state:'reserved' as const,binding:authorizedBinding};
    },
    async queue(_auth,binding,tag,cipher){
     if(!grant||binding!==authorizedBinding||identity.expiresAt<=Math.floor(config.now()/1000))throw Error('broker unavailable');
     const result=await config.broker.consume(grant,binding,tag,cipher);
     if(result!=='queued')throw Error('broker unavailable');return 'queued' as const;
    }},authorization,input);
  },
  complete:(authorization:string,input:Record<string,unknown>)=>verifiedCompletion(config.completion,authorization,input),
 };
}
