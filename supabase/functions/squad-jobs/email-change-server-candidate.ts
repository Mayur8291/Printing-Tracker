/** Prepared worker composition; compiled-off queue registration, no provider activation. */
import {emailChangeTransport} from '../_shared/squad-email-change-transport.ts';
import type {EmailChangeTarget} from '../_shared/squad-email-change-target.ts';
import type {ProjectMailConfig,ProofMailTransportFactory} from '../_shared/squad-mail.ts';
import {composeAttestedEmailChangeMailCandidate} from './email-change-attested-runtime.ts';
export function createEmailChangeWorkerCandidate(options:{target:EmailChangeTarget;anonKey:string;serviceKey:string;accountSecret:string;mail:ProjectMailConfig;fetch?:typeof fetch;transport?:ProofMailTransportFactory}){
 const transport=emailChangeTransport({projectRef:options.target.projectRef,anonKey:options.anonKey,serviceKey:options.serviceKey,fetch:options.fetch});
 return composeAttestedEmailChangeMailCandidate({...options,rpc:transport.mail,probe:transport.probe});
}
