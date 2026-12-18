import {EMAIL_CHANGE_RELEASE_CODE_READY} from '../_shared/squad-email-change-config.ts';
import {createEmailChangeWorkerCandidate} from './email-change-server-candidate.ts';
/** Server-only composition candidate. The queue pump accepts this handler only
 * through the prepared factory; its runtime gate stays compiled off until the release, target and cutover
 * checks and the exact worker RPCs have been reviewed together. */
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import {proofMailer,type ProjectMailConfig,type ProofMailTransportFactory} from '../_shared/squad-mail.ts';
import {emailChangeMail} from './email-change-mail.ts';
import {emailChangeMailRpcPorts,type EmailChangeMailRpc} from './email-change-rpc-ports.ts';
type Ports=Omit<Parameters<typeof emailChangeMail>[0],'crypto'|'send'>;
export function composeEmailChangeMailCandidate(options:{accountSecret:string;mail:ProjectMailConfig;ports:Ports;transport?:ProofMailTransportFactory}){
 const crypt=accountCrypto(options.accountSecret),send=proofMailer(options.mail,options.transport);
 return (jobId:string,leaseId:string)=>emailChangeMail({...options.ports,crypto:crypt,send},jobId,leaseId);
}
/** The RPC transport must be the existing service-only worker transport. */
export function composeEmailChangeMailRpcCandidate(options:{accountSecret:string;mail:ProjectMailConfig;rpc:EmailChangeMailRpc;transport?:ProofMailTransportFactory}){
 return composeEmailChangeMailCandidate({...options,ports:emailChangeMailRpcPorts(options.rpc)});
}
/** An environment variable alone cannot turn on this unreviewed worker. */
export function emailChangeMailRuntime(requested:boolean,options?:Parameters<typeof createEmailChangeWorkerCandidate>[0]){if(!EMAIL_CHANGE_RELEASE_CODE_READY||!requested||!options)return undefined;return createEmailChangeWorkerCandidate(options)}
