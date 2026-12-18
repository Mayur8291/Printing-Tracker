import type {Rpc} from './handler.ts';
import {accountCrypto} from '../_shared/squad-account-crypto.ts';
import {MailDeliveryError,type ProofPurpose} from '../_shared/squad-mail.ts';
export function accountMail(rpc:Rpc,crypto:ReturnType<typeof accountCrypto>,send:(id:string,email:string,purpose:ProofPurpose,code:string,ticket?:string)=>Promise<void>){
 return async(job:{id:string;lease_token:string})=>{
  const args={p_id:job.id,p_lease_token:job.lease_token};
  const message=await rpc('squad_account_mail_prepare',args) as {skip?:boolean;assisted?:boolean;flow_id:string;email:string;purpose:ProofPurpose;ciphertext:string;expires_at:string};
  let sent=false,error:string|null=null,phase='expiry';
  if(!message.skip){
   try{
    if(Date.parse(message.expires_at)<=Date.now())throw new Error('expired');
    phase='decrypt';const code=await crypto.open(message.flow_id,message.email,message.ciphertext);
    const ticket=message.assisted?await crypto.ticket(message.flow_id,message.email,message.purpose):undefined;
    phase='deliver';await send(message.flow_id,message.email,message.purpose,code,ticket);sent=true;
    console.log('SCOTT_PROOF_MAIL_ACCEPTED',JSON.stringify({job_id:job.id,purpose:message.purpose}));
   }catch(e){
    const failure=e instanceof MailDeliveryError?e:null;
    if(e instanceof Error&&e.message==='mail_recipient_not_enabled')error='MAIL_NOT_ENABLED';
    else if(failure&&!failure.retryable)error='MAIL_REJECTED';
    else error='PROVIDER_UNAVAILABLE';
    console.error('SCOTT_PROOF_MAIL_FAILURE',JSON.stringify({
     phase,job_id:job.id,purpose:message.purpose,reason:failure?.reason??error,
    }));
   }
  }
  return await rpc('squad_account_mail_finish',{...args,p_sent:sent,p_error:error}) as {id:string;state:string;error_code?:string};
 };
}
