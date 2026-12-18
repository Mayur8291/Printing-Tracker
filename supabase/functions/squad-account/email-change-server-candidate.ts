/** Executable prepared server composition with target-bound credential transport.
 * No deployed dependency factory calls this; target probe and release approval
 * are separate prerequisites. Credentials stay in this server-only closure. */
import {authAdmin} from '../_shared/squad-auth.ts';
import {emailChangeTransport} from '../_shared/squad-email-change-transport.ts';
import type {EmailChangeTarget} from '../_shared/squad-email-change-target.ts';
import {composeAttestedEmailChangeCandidate} from './email-change-attested-runtime.ts';
export function createEmailChangeServerCandidate(options:{target:EmailChangeTarget;anonKey:string;serviceKey:string;accountSecret:string;proofSecret:string;fetch?:typeof fetch}){
 const projectRef=options.target.projectRef;
 const transport=emailChangeTransport({projectRef,anonKey:options.anonKey,serviceKey:options.serviceKey,fetch:options.fetch});
 const auth=authAdmin(`https://${projectRef}.supabase.co`,options.serviceKey,options.fetch);
 return composeAttestedEmailChangeCandidate({...options,projectRef,rpc:transport.account,probe:transport.probe,auth});
}
