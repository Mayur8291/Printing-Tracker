/** Prepared worker composition, reachable only through the compiled-off queue factory. Existing
 * recipient restrictions remain inside proofMailer; no delivery flag is set. */
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import {proofMailer,type ProjectMailConfig,type ProofMailTransportFactory} from '../_shared/squad-mail.ts';
import {emailChangeTargetGuard,type EmailChangeTarget,type EmailChangeTargetProbe} from '../_shared/squad-email-change-target.ts';
import {emailChangeMailRpcPorts,type EmailChangeMailRpc} from './email-change-rpc-ports.ts';
import {emailChangeMail} from './email-change-mail.ts';
export function composeAttestedEmailChangeMailCandidate(options:{target:EmailChangeTarget;probe:EmailChangeTargetProbe;accountSecret:string;mail:ProjectMailConfig;rpc:EmailChangeMailRpc;transport?:ProofMailTransportFactory;now?:()=>number}){
 if(options.mail.projectRef!==options.target.projectRef)throw Error('email_change_target_unavailable');
 const guard=emailChangeTargetGuard(options.target,options.probe,options.now);
 const ports=emailChangeMailRpcPorts(async(...args)=>{await guard();return options.rpc(...args)});
 const send=proofMailer(options.mail,options.transport),crypto=accountCrypto(options.accountSecret);
 return async(jobId:string,leaseId:string)=>{
  await guard();
  return emailChangeMail({...ports,crypto,send:async(...args)=>{await guard();return send(...args)}},jobId,leaseId);
 };
}
