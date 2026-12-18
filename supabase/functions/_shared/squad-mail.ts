import nodemailer from 'npm:nodemailer@10.3.1';
import addressparser from 'npm:nodemailer@10.3.1/lib/addressparser/index.js';
/** SMTP configuration may contain either an email or a display-name mailbox. */
export function mailSender(value:string):{address:string;name:string}{
 if(/[\r\n\x00]/.test(value))throw new Error('mail_sender_invalid');
 const parsed=addressparser(value);
 if(parsed.length!==1||!('address' in parsed[0]))throw new Error('mail_sender_invalid');
 const sender=parsed[0];
 if(typeof sender.address!=='string')throw new Error('mail_sender_invalid');
 if(!/^[^\s\x00-\x1f\x7f<>;,"@]+@[^\s\x00-\x1f\x7f<>;,"@]+\.[^\s\x00-\x1f\x7f<>;,"@]+$/.test(sender.address))throw new Error('mail_sender_invalid');
 return {address:sender.address,name:sender.name?.replace(/\bsquad(?:[\s_-]*one)?\b/gi,'Scott One')||'Scott One'};
}
export interface MailConfig {host:string;port:number;username:string;password:string;sender:string;allowedRecipients?:string[];}
export type ProofPurpose='login'|'register'|'confirm'|'recovery'|'invite'|'email_change';
const labels:Record<ProofPurpose,string>={login:'sign-in',register:'registration',confirm:'email confirmation',recovery:'password recovery',invite:'account invitation',email_change:'email change'};
export function proofMessage(id:string,recipient:string,purpose:ProofPurpose,code:string,ticket?:string,origin?:string){
 if(!/^[0-9a-f-]{36}$/i.test(id)||!/^\d{8}$/.test(code)||!Object.hasOwn(labels,purpose)||recipient.length>254||!/^[^\s\x00-\x1f\x7f<>;,"@]+@[^\s\x00-\x1f\x7f<>;,"@]+\.[^\s\x00-\x1f\x7f<>;,"@]+$/.test(recipient))throw new Error('invalid_proof_mail');
 if(purpose==='login'||ticket!==undefined){
  const login=purpose==='login';
  if(ticket!==undefined&&(!['login','recovery'].includes(purpose)||!/^[a-f0-9]{64}$/.test(ticket)
    ||!origin||!/^https:\/\/[a-z0-9.-]+$/.test(origin)||new URL(origin).origin!==origin))throw new Error('mail_recipient_not_enabled');
  const link=ticket?origin+'/account/'+(login?'sign-in-link':'reset-link')+'#ticket='+ticket:'';
  const subject=login?(link?'Your ScottOne sign-in link':'Your ScottOne sign-in code'):'Reset your ScottOne password';
  const action=login?'Sign in to ScottOne':'Choose a new password';
  const instruction=login?(link?'Open the link to sign in here, or select “I already have a code” in the app. Use either option once.':'Enter this code in ScottOne to sign in. Your password will stay the same.'):'Open this link to choose a new password. Your current password works until you save a new one.';
  const note='Valid for '+(login?'10':'15')+' minutes from the request. Never share this email, even with ScottOne staff. If you did not request it, you can ignore it.';
  return {to:{address:recipient,name:''},messageId:`<squad-${id}@scottinternational.com>`,subject,
   text:[subject,instruction,link,login?code:'',note].filter(Boolean).join('\n\n'),
   html:`<div style="font:16px/1.6 Arial,sans-serif;color:#202127;max-width:480px;margin:auto;padding:24px"><b style="color:#c10b21">ScottOne</b><h2>${subject}</h2><p>${instruction}</p>${link?`<a style="display:inline-block;padding:12px 20px;border-radius:10px;background:#c10b21;color:white;text-decoration:none" href="${link}">${action}</a>`:''}${login?`<p style="font:bold 30px monospace;letter-spacing:4px">${code}</p>`:''}<p style="color:#555860;font-size:14px">${note}</p></div>`};
 }
 return{to:{address:recipient,name:''},messageId:`<squad-${id}@scottinternational.com>`,subject:`Your Scott One ${labels[purpose]} code`,
 text:`Your Scott One ${labels[purpose]} code is:\n\n${code}\n\n${purpose==='invite'?`Invitation request ID: ${id}\n\n`:''}It expires 15 minutes after your request. Enter it only in the Scott One app or dashboard where you requested it. Do not share this code.\n\n${purpose==='email_change'?'If you did not request this change, you can ignore this message.':'Email confirmation does not automatically approve your business account. If you did not request this message, you can ignore it.'}`};
}
export interface ProofMailTransport {
 sendMail(message:Record<string,unknown>):Promise<{accepted?:unknown[];rejected?:unknown[]}>;
 close():void;
}
export type ProofMailTransportFactory=(options:Record<string,unknown>)=>ProofMailTransport;
export type ProjectMailConfig=MailConfig&{projectRef:string;accessOrigin?:string};

// Never retain raw SMTP replies. They may contain addresses or message content.
export class MailDeliveryError extends Error {
 constructor(readonly reason:'recipient_suppressed'|'message_rejected'|'temporary'|'unconfirmed'){
  super('mail_delivery_unavailable');
 }
 get retryable(){return this.reason==='temporary'||this.reason==='unconfirmed';}
}

function classifyReply(error:unknown):MailDeliveryError{
 const e=error as {responseCode?:number;command?:string;response?:string}|null;
 const status=e?.responseCode;
 if(!Number.isInteger(status)||!status)return new MailDeliveryError('unconfirmed');
 if(e?.command==='DATA'||e?.command==='RCPT TO'){
  // MailerSend uses 450 for an explicit suppression as well as transient failures.
  if(status>=400&&status<600&&typeof e.response==='string'&&
     /\brecipient is suppressed\b/i.test(e.response)){
   return new MailDeliveryError('recipient_suppressed');
  }
  if(status>=500&&status<600)return new MailDeliveryError('message_rejected');
 }
 return new MailDeliveryError(status>=400&&status<500?'temporary':'unconfirmed');
}
export function assertMailRecipient(config:ProjectMailConfig,recipient:string){
 if(!['scvojtvgnkmbupvyslmb','levwrmvqdntngeasrtnb'].includes(config.projectRef)||!config.host||!config.username||!config.password||!config.sender||![2525,465].includes(config.port))throw new Error('mail_recipient_not_enabled');
 if(config.projectRef==='scvojtvgnkmbupvyslmb'&&(!config.allowedRecipients?.length||!recipient.endsWith('@mailinator.com')))throw new Error('mail_recipient_not_enabled');
 if(config.allowedRecipients&&!config.allowedRecipients.includes(recipient))throw new Error('mail_recipient_not_enabled');
}
/** Shared bounded transport; the verified recipient overrides message fields. */
export async function deliverMail(config:ProjectMailConfig,recipient:string,message:Record<string,unknown>,createTransport:ProofMailTransportFactory=(options)=>nodemailer.createTransport(options)){
 assertMailRecipient(config,recipient);
 const sender=mailSender(config.sender);
 const transport=createTransport({host:config.host,port:config.port,secure:config.port===465,requireTLS:true,
  tls:{rejectUnauthorized:true,minVersion:'TLSv1.2'},auth:{user:config.username,pass:config.password},
  connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,pool:false,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true});
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const deadline=new Promise<never>((_resolve,reject)=>{timer=setTimeout(()=>{transport.close();reject(new Error('mail_delivery_unavailable'));},35000);});
  const result=await Promise.race([transport.sendMail({...message,to:{address:recipient,name:''},from:sender}),deadline]);
  if(!result.accepted?.includes(recipient)||result.rejected?.length)throw new Error('mail_unconfirmed');
 }catch(error){
  const e=error as {code?:string;responseCode?:number;command?:string};
  const failure=classifyReply(error);
  console.error('SCOTT_MAIL_DELIVERY_FAILURE',JSON.stringify({
   reason:failure.reason,
   code:['EAUTH','ESOCKET','ETIMEDOUT','ECONNECTION','EDNS','ETLS','EENVELOPE','EMESSAGE'].includes(e?.code??'')?e.code:'OTHER',
   responseCode:typeof e?.responseCode==='number'&&Number.isInteger(e.responseCode)&&e.responseCode>=100&&e.responseCode<600?e.responseCode:null,
   command:['CONN','EHLO','HELO','STARTTLS','AUTH','AUTH PLAIN','AUTH LOGIN','MAIL FROM','RCPT TO','DATA'].includes(e?.command??'')?e.command:'OTHER',
  }));
  throw failure;
 }
 finally{clearTimeout(timer);transport.close();}
}
export function proofMailer(config:ProjectMailConfig,createTransport?:ProofMailTransportFactory){
 // Incomplete optional SMTP settings never prevent unrelated jobs from booting.
 return async(id:string,recipient:string,purpose:ProofPurpose,code:string,ticket?:string)=>{
  assertMailRecipient(config,recipient);
  await deliverMail(config,recipient,proofMessage(id,recipient,purpose,code,ticket,config.accessOrigin),createTransport);
 };
}
