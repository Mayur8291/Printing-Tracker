import {EMAIL_CHANGE_RELEASE_CODE_READY} from '../_shared/squad-email-change-config.ts';
import {createEmailChangeServerCandidate} from './email-change-server-candidate.ts';
/** Server-only composition candidate. Nothing in the deployed dependency
 * factory calls this module. The runtime gate is intentionally compiled off:
 * an environment variable alone cannot turn on an unreviewed email writer.
 * Future activation requires concrete, reviewed target/catalog/ownership
 * attestation and server RPC grants, not merely changing configuration. */
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import {emailChangeProof} from '../_shared/squad-email-change-proof.ts';
import {createOriginalEmailReceiptVerifier} from '../_shared/squad-email-change-receipt-jwt.ts';
import {type AuthAdmin} from '../_shared/squad-auth.ts';
import {createInactiveEmailChangeAdapter} from './email-change-adapter.ts';
import {exactAuthUpdate,verifiedCompletion} from './email-change-completion.ts';
import {emailChangeRpcPorts,type EmailChangeRpc} from './email-change-rpc-ports.ts';

type CompletionPorts=Omit<Parameters<typeof verifiedCompletion>[0],'proof'|'updateAuth'|'now'|'receipt'> & {
 /** Server-only exact receipt lookup; never receives an unverified subject. */
 receipt:(subject:string,session:string,flow:string,key:string)=>Promise<'committed'|'unknown'>;
};
type Broker=Parameters<typeof createInactiveEmailChangeAdapter>[0]['broker'];
type Options={projectRef:string;accountSecret:string;proofSecret:string;broker:Broker;completion:CompletionPorts;auth:AuthAdmin;now?:()=>number;fetch?:typeof fetch};

/** Pure composition for isolated tests and future review. Caller-provided
 * ports must enforce the SQL transaction/session and provider contracts; this
 * function does not attest a target, authorize activation or install grants. */
export function composeEmailChangeCandidate(options:Options){
 const now=options.now??Date.now;
 const proof=emailChangeProof(options.proofSecret),crypt=accountCrypto(options.accountSecret);
 const verifier=createOriginalEmailReceiptVerifier({projectRef:options.projectRef,fetch:options.fetch,now});
 return createInactiveEmailChangeAdapter({broker:options.broker,crypto:crypt,proof,now,
  receiptIdentity:authorization=>verifier.verify(authorization),
  completion:{...options.completion,proof,now,updateAuth:exactAuthUpdate(options.auth,now),
   async receipt(authorization,flow,key){
    const identity=await verifier.verify(authorization);
    return identity?options.completion.receipt(identity.authId,identity.sessionId,flow,key):'unknown';
   }}});
}

/** Candidate production transport binding. The factory gate below remains
 * off; the reviewed RPC wrappers and grants do not exist on the target yet. */
export function composeEmailChangeRpcCandidate(options:Omit<Options,'broker'|'completion'> & {rpc:EmailChangeRpc}){
 const verifier=createOriginalEmailReceiptVerifier({projectRef:options.projectRef,fetch:options.fetch,now:options.now});
 const ports=emailChangeRpcPorts(options.rpc,authorization=>verifier.verify(authorization));
 return composeEmailChangeCandidate({...options,...ports});
}

/** Fail closed even if an operator accidentally sets a gate. There is currently
 * no reviewed target/catalog/cutover attestation capability in this factory. */
export function emailChangeRuntime(requested:boolean,options?:Parameters<typeof createEmailChangeServerCandidate>[0]){
 if(!EMAIL_CHANGE_RELEASE_CODE_READY||!requested||!options)return undefined;
 return createEmailChangeServerCandidate(options);
}
