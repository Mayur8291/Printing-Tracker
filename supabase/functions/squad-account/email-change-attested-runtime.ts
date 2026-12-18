/** Prepared composition only; deployed emailChangeRuntime remains compiled off.
 * The separately reviewed probe/transport must bind the same exact project.
 * This module neither creates grants nor establishes source ownership. */
import {composeEmailChangeRpcCandidate} from './email-change-runtime.ts';
import {emailChangeTargetGuard,type EmailChangeTarget,type EmailChangeTargetProbe} from '../_shared/squad-email-change-target.ts';
type Options=Parameters<typeof composeEmailChangeRpcCandidate>[0];
export function composeAttestedEmailChangeCandidate(options:Options & {target:EmailChangeTarget;probe:EmailChangeTargetProbe}){
 if(options.projectRef!==options.target.projectRef)throw Error('email_change_target_unavailable');
 const guard=emailChangeTargetGuard(options.target,options.probe,options.now);
 return composeEmailChangeRpcCandidate({...options,
  rpc:async(...args)=>{await guard();return options.rpc(...args)},
  auth:{
   get:async id=>{await guard();return options.auth.get(id)},
   // Email change never creates identities, even through a supplied adapter.
   create:async()=>{throw Error('email_change_target_unavailable')},
   update:async(id,body)=>{await guard();return options.auth.update(id,body)},
  },
 });
}
